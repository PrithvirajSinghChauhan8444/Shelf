use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

/// Hash an in-memory buffer with BLAKE3 and return lowercase hex.
pub fn hash_bytes(bytes: &[u8]) -> String {
    blake3::hash(bytes).to_hex().to_string()
}

/// Stream a file through BLAKE3 without loading it all into memory.
pub fn hash_file(path: &Path) -> io::Result<String> {
    let mut file = File::open(path)?;
    let mut hasher = blake3::Hasher::new();
    let mut buffer = [0u8; 64 * 1024];

    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }

    Ok(hasher.finalize().to_hex().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn hash_bytes_matches_known_blake3_vector() {
        // Official BLAKE3 test vector for the empty input.
        assert_eq!(
            hash_bytes(b""),
            "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262"
        );
    }

    #[test]
    fn hash_file_matches_hash_bytes() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let path = std::env::temp_dir().join(format!("file-monitoring-hash-{unique}.bin"));
        let contents = b"local photos test payload";
        fs::write(&path, contents).unwrap();

        let from_file = hash_file(&path).unwrap();
        fs::remove_file(&path).unwrap();

        assert_eq!(from_file, hash_bytes(contents));
    }
}
