use file_monitoring::{reconcile_new_files, WatcherConfig};
use std::env;
use std::path::PathBuf;
use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();

    if args.is_empty() || args.iter().any(|arg| arg == "-h" || arg == "--help") {
        print_usage();
        return if args.is_empty() {
            ExitCode::from(2)
        } else {
            ExitCode::SUCCESS
        };
    }

    if args[0] != "--reconcile" {
        eprintln!("unknown argument: {}", args[0]);
        print_usage();
        return ExitCode::from(2);
    }

    let roots: Vec<PathBuf> = args[1..].iter().map(PathBuf::from).collect();
    if roots.is_empty() {
        eprintln!("--reconcile requires at least one folder path");
        return ExitCode::from(2);
    }

    let config = WatcherConfig::new(roots);
    eprintln!(
        "file-monitoring: reconciling {} path(s) (pending-deletion TTL {:?}, debounce {:?})",
        config.watched_paths.len(),
        config.pending_deletion_ttl,
        config.debounce_window
    );

    match reconcile_new_files(&config.watched_paths) {
        Ok(events) => {
            match serde_json::to_string_pretty(&events) {
                Ok(json) => println!("{json}"),
                Err(error) => {
                    eprintln!("failed to serialize events: {error}");
                    return ExitCode::FAILURE;
                }
            }
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("reconciliation failed: {error}");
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
