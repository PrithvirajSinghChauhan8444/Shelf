use metadata_and_thumbnails::{
    extract_basic, FileType, ThumbnailCache, ThumbnailRequest,
};
use std::env;
use std::path::PathBuf;
use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();

    if args.len() < 2 || args.iter().any(|arg| arg == "-h" || arg == "--help") {
        print_usage();
        return if args.is_empty() {
            ExitCode::from(2)
        } else {
            ExitCode::SUCCESS
        };
    }

    match args[0].as_str() {
        "--inspect" => inspect(&args[1..]),
        other => {
            eprintln!("unknown command: {other}");
            print_usage();
            ExitCode::from(2)
        }
    }
}

fn inspect(paths: &[String]) -> ExitCode {
    let cache = ThumbnailCache::new(env::var("THUMBNAIL_CACHE_DIR").unwrap_or_else(|_| {
        PathBuf::from("../../data/thumbnail-cache")
            .to_string_lossy()
            .into_owned()
    }));

    let mut output = Vec::new();
    for raw_path in paths {
        let path = PathBuf::from(raw_path);
        match extract_basic(&path) {
            Ok(metadata) => {
                let file_type = FileType::from_path(&path);
                let request = ThumbnailRequest::new(&path, "pending-hash");
                let plan = cache.path_for(&request.content_hash);
                output.push(serde_json::json!({
                    "metadata": metadata,
                    "file_type": file_type,
                    "thumbnail_cache_path": plan,
                    "cache_decision": "generate (hash comes from orchestrator)",
                }));
            }
            Err(error) => {
                output.push(serde_json::json!({
                    "file_path": raw_path,
                    "error": error.to_string(),
                }));
            }
        }
    }

    match serde_json::to_string_pretty(&output) {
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
    eprintln!("Prints basic metadata, detected file type, and the planned thumbnail cache path.");
    eprintln!("Actual metadata extraction and thumbnail generation arrive in later milestones.");
}
