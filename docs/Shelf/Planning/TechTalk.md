

# STORAGE

- **SQLite** — metadata, junctions, trash state
- **LanceDB** — vectors (Phase 1, not yet finalized but leaning)
- **Filesystem cache + SQLite pointers** — thumbnails (simple version, Rust-owned)
- **KuzuDB** — graph (Phase 2)


# Backend Service Layer


## File watcher/ingestion
 
### Language 

- **RUST**

### Reason

- *This service runs continuously runs in the background to :*
	- *Watch OS LEVEL changes*
	-  *Hash Files*
	- *Memory Management*
	
-  *Libraries that can help in building this efficiently*


## Thumbnail generation



### Language
- **RUST**

### Reason

- This service needs to run multiple times (every time a file changed) 
- CPU heavy as may be running for many files (hundred or more)
- This service can share the same hashing (BLAKE3) and file-identity logic as the [[#File watcher/ingestion|watcher]] without crossing a language boundary.


## Metadata extraction

### Language

- **RUST**

### Reason

- Runs in combination with the [[#Thumbnail generation]]
- This service needs to run multiple times (every time a file changed) 
- CPU heavy as may be running for many files (hundred or more)
- This service can share the same hashing (BLAKE3) and file-identity logic as the [[#File watcher/ingestion|watcher]] without crossing a language boundary.



## Duplicate Detection

### Language

- **RUST**

### Reason

- This service can share the same hashing (BLAKE3) and file-identity logic as the [[#File watcher/ingestion|watcher]] without crossing a language boundary.




# Orchestration/Server Layer 

## Language
- ***GO***


## Cross Language Communication

*How all the languages/layers communicate with each other *

### Request/response

*This covers Go ↔ Python (embed this image, answer this query) and Go ↔ Rust (get file info) where something asks a direct question and needs a direct answer.*

#### Language

- **REST/HTTP + JSON**

-  gRPC (other option )
	- Better than REST in speed
	- Strict contract between services
	- Enforcement at compile time 
	- Better library
	- *More upfront setup (writing `.proto` files, generating code per language) than something simpler *
	- *Debugging is HARD*
	- It's all features are not that much required
	- **Will definitely implement some day**
	

#### Reason
- Easy to Debug
- Every language has trivial HTTP client/server support


### Queue (fire-and-continue track)
***This covers Rust → Go (file changed, needs thumbnail, needs reprocessing) — events that get published without the producer waiting around for a response.***

#### Language
- ***REDIS***

#### Reason
- Fast
- Handles Concurrency better

# AI Pipeline Layer

As usual we will use ***PYTHON***

1. **Embedding** 
2. **Retrieval**
3. **STT**
4. **TTS**

# Client

1. ***TypeScript***
2. ***React***






