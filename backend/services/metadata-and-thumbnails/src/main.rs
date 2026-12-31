use metadata_and_thumbnails::{extract_basic, ThumbnailCache};
use serde_json::{json, Value};
use std::env;
use std::path::PathBuf;
use std::process::ExitCode;

const USAGE_EXIT_CODE: u8 = 2;

#[derive(Debug, PartialEq, Eq)]
enum CliCommand<'a> {
    Help,
    Inspect(&'a [String]),
}

#[derive(Debug, PartialEq, Eq)]
enum CliParseError {
    MissingCommand,
    MissingInspectPaths,
    UnknownCommand(String),
}

impl CliParseError {
    fn exit_code(&self) -> u8 {
        USAGE_EXIT_CODE
    }
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    match parse_command(&args) {
        Ok(CliCommand::Help) => {
            print_usage();
            ExitCode::SUCCESS
        }
        Ok(CliCommand::Inspect(paths)) => inspect(paths),
        Err(error) => report_parse_error(&error),
    }
}

fn parse_command(args: &[String]) -> Result<CliCommand<'_>, CliParseError> {
    if args.iter().any(|arg| arg == "-h" || arg == "--help") {
        return Ok(CliCommand::Help);
    }
    let Some((command, rest)) = args.split_first() else {
        return Err(CliParseError::MissingCommand);
    };
    match command.as_str() {
        "--inspect" if rest.is_empty() => Err(CliParseError::MissingInspectPaths),
        "--inspect" => Ok(CliCommand::Inspect(rest)),
        other => Err(CliParseError::UnknownCommand(other.to_string())),
    }
}

fn report_parse_error(error: &CliParseError) -> ExitCode {
    match error {
        CliParseError::MissingCommand => {}
        CliParseError::MissingInspectPaths => eprintln!("missing file argument for --inspect"),
        CliParseError::UnknownCommand(command) => eprintln!("unknown command: {command}"),
    }
    print_usage();
    ExitCode::from(error.exit_code())
}

fn inspect(paths: &[String]) -> ExitCode {
    let cache = ThumbnailCache::new(resolve_cache_dir());
    let output: Vec<Value> = paths
        .iter()
        .map(|raw_path| inspect_path(raw_path, &cache))
        .collect();
    print_json(&output)
}

fn resolve_cache_dir() -> PathBuf {
    env::var("THUMBNAIL_CACHE_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("../../data/thumbnail-cache"))
}

fn inspect_path(raw_path: &str, cache: &ThumbnailCache) -> Value {
    let path = PathBuf::from(raw_path);
    match extract_basic(&path) {
        Ok(metadata) => json!({
            "metadata": metadata,
            "file_type": metadata.file_type,
            "thumbnail_cache_dir": cache.root(),
            "thumbnail_cache_path": Value::Null,
            "cache_decision": "generate (hash comes from orchestrator)",
        }),
        Err(error) => json!({
            "file_path": raw_path,
            "error": error.to_string(),
        }),
    }
}

fn print_json(value: &[Value]) -> ExitCode {
    match serde_json::to_string_pretty(value) {
        Ok(json) => {
            println!("{json}");
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("failed to serialize output: {error}");
            ExitCode::FAILURE
        }
    }
}

fn print_usage() {
    eprintln!("Usage: metadata-and-thumbnails --inspect <file> [<file> ...]");
    eprintln!();
    eprintln!("Prints basic metadata, detected file type, and thumbnail cache details.");
    eprintln!("Actual metadata extraction and thumbnail generation arrive in later milestones.");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|entry| (*entry).to_string()).collect()
    }

    #[test]
    fn parses_help_flag_with_priority() {
        assert_eq!(parse_command(&args(&["--help"])), Ok(CliCommand::Help));
        assert_eq!(parse_command(&args(&["-h"])), Ok(CliCommand::Help));
        assert_eq!(
            parse_command(&args(&["--inspect", "--help"])),
            Ok(CliCommand::Help)
        );
    }

    #[test]
    fn rejects_empty_missing_and_unknown_commands_with_exit_code_two() {
        for (input, expected) in [
            (args(&[]), CliParseError::MissingCommand),
            (args(&["--inspect"]), CliParseError::MissingInspectPaths),
            (
                args(&["--bogus"]),
                CliParseError::UnknownCommand("--bogus".to_string()),
            ),
        ] {
            let error = parse_command(&input).unwrap_err();
            assert_eq!(error, expected);
            assert_eq!(error.exit_code(), 2);
        }
    }

    #[test]
    fn parses_valid_inspect_command() {
        let input = args(&["--inspect", "photo.jpg", "notes.md"]);
        assert_eq!(parse_command(&input), Ok(CliCommand::Inspect(&input[1..])));
    }

    #[test]
    fn inspect_path_emits_null_thumbnail_cache_path_without_hash() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let path = env::temp_dir().join(format!("metadata-cli-{unique}.png"));
        fs::write(&path, b"png").unwrap();

        let cache = ThumbnailCache::new("/tmp/thumb-cache");
        let output = inspect_path(&path.to_string_lossy(), &cache);
        fs::remove_file(&path).unwrap();

        assert_eq!(output["file_type"], "image");
        assert!(output["thumbnail_cache_path"].is_null());
        assert_eq!(output["thumbnail_cache_dir"], "/tmp/thumb-cache");
    }
}
