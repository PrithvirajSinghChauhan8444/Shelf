use file_monitoring::{reconcile_new_files, FileEvent, WatcherConfig};
use std::env;
use std::path::PathBuf;
use std::process::ExitCode;

enum CliCommand {
    Help,
    Reconcile(Vec<PathBuf>),
}

fn main() -> ExitCode {
    let raw_args: Vec<String> = env::args().skip(1).collect();
    match parse_command(&raw_args) {
        Ok(CliCommand::Help) => {
            print_usage();
            ExitCode::SUCCESS
        }
        Ok(CliCommand::Reconcile(roots)) => run_reconcile(roots),
        Err(message) => {
            if !message.is_empty() {
                eprintln!("{message}");
            }
            print_usage();
            ExitCode::from(2)
        }
    }
}

fn parse_command(raw_args: &[String]) -> Result<CliCommand, String> {
    if raw_args.is_empty() {
        return Err(String::new());
    }
    if raw_args.iter().any(|arg| arg == "-h" || arg == "--help") {
        return Ok(CliCommand::Help);
    }
    if raw_args[0] != "--reconcile" {
        return Err(format!("unknown argument: {}", raw_args[0]));
    }
    let roots: Vec<PathBuf> = raw_args[1..].iter().map(PathBuf::from).collect();
    if roots.is_empty() {
        return Err("--reconcile requires at least one folder path".to_string());
    }
    Ok(CliCommand::Reconcile(roots))
}

fn run_reconcile(roots: Vec<PathBuf>) -> ExitCode {
    let config = WatcherConfig::new(roots);
    eprintln!(
        "file-monitoring: reconciling {} path(s) (pending-deletion TTL {:?}, debounce {:?})",
        config.watched_paths.len(),
        config.pending_deletion_ttl,
        config.debounce_window
    );

    let events = match reconcile_new_files(&config.watched_paths) {
        Ok(collected) => collected,
        Err(error) => {
            eprintln!("reconciliation failed: {error}");
            return ExitCode::FAILURE;
        }
    };
    print_events_json(&events)
}

fn print_events_json(events: &[FileEvent]) -> ExitCode {
    match serde_json::to_string_pretty(events) {
        Ok(json) => {
            println!("{json}");
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("failed to serialize events: {error}");
            ExitCode::FAILURE
        }
    }
}

fn print_usage() {
    eprintln!("Usage: file-monitoring --reconcile <folder> [<folder> ...]");
    eprintln!();
    eprintln!("Walks the given folders once and prints new_file events as JSON.");
    eprintln!("Daemon mode (live OS events + Redis Streams publishing) is the next milestone.");
}
