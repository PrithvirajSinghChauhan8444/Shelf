 
# Architectural decisions

## Request Dispatch

A container/payload is specially made to be sent as a request based upon the follwing condition :-
- TTL time from the time of file append.
- Max number of files to generate an thumbnail for.
When any of these conditions hits, the request is sent  





# Backend Service Layer

## File watcher/ingestion

Refer [[TechTalk#File watcher/ingestion|File watcher/ingestion]]

### Responsibilities

- Watches pre-specified folders/files/paths
- Copmutes Hash for File modification 
- Distinguish between rename/move from delete(old location)+create (new location)
- Communicating with [[TechTalk#Orchestration/Server Layer|Orchestrator]] (Go) to tell about the event 
- Itself never takes action
- Only a watcher which can not take any action 
- Keeps a log of activity of file modification (rename/move)


### Working
#### Inputs

- A list of watched folder paths (config, user-specified)

- Raw OS filesystem events (create, modify, delete, rename — where the OS provides it directly) ***Daemon Mode***

- Current known-file state from SQLite (to compare against on startup/reconciliation)

#### Modes

##### Daemon Mode

- Listens to live OS filesystem events
- Reacts to each event as it happens — near-instant detection

##### Reconciliation Mode

- No live events available for the offline period
- Walks watched folders, lists files currently present
- Compares against last known state in SQLite (paths + hashes)
	- *Before hashing, does a cheap stat check (mtime + size) against SQLite's stored values - Both match → skip, no hash needed - Either differs → then hash and compare (git-style approach — avoids rehashing every file on every reconciliation)*
- Derives what happened while offline (new / moved / changed / deleted)
- Switches to Daemon Mode once caught up (*optional*)


#### States

- **Pending-deletion table** — *files that disappeared, held briefly before being confirmed as real deletes*

	WHAT :
	- OS signals does not tell about the file operation performed, they simply tells if the path exist or not. It is the duty of the system to detect what (rename/move) has happened
	
	- HOW IT WORKS:
		1. A signal is received about a file/path disappearing
		2. Our system sees the path and puts the path in an separate container (HOLD not deleting from the database, Holds for a specific time with timestamp of signal arrival)
		3. Now a search is started for a new signal of file creation.
		4. A signal for a new file is found in that time window(timestamp close to stored file)
		5. The file at the path is hashed and compared with old hash(Database contains Hash)
		6. If the hashes match then the file was `Moved/Renamed` otherwise it is considered to be deleted.
			- **Edge Case :** Moving and changing content, can lead to file which actually moved be marked as deleted due to hash mismatch
			- **Solution :** 
				- Comparing Metadata
				- Asking user (TTL Disabled completely or For specific folder (Tag Based))
				

- **Debounce buffer** — *recent events held briefly and grouped, so a burst of files doesn't create a flood of separate signals. Protects the GO backend from getting multiple calls when multiple are not needed.*


#### Flow

- **File Appear** :
		- ***Compute hash → check pending-deletion table → match = rename/move, no match = new file***

- **File disappears** 
	- ***Hold in pending-deletion → nothing claims it after debounce window → confirmed delete***

- **File modified in place** 
	- **Daemon Mode:** 
		- ***OS fires MODIFY event directly → recompute hash → compare to stored hash → same = no-op, different = content-changed****
	- **Reconciliation Mode:**
		- ***no live event exists → discovered during startup walk via the stat pre-check above → same outcome once triggered****

- **Bursts of events** 
	- ***Debounced and grouped before being reported onward***

#### Output

***This service never conducts any kind of execution this is only an watcher which sees and reports to the [[TechTalk#Orchestration/Server Layer|Orchestrator]] ***

- Gives a list of Events to the [[TechTalk#Orchestration/Server Layer|Orchestrator]] *like new_files , moved_files , updated_files, deleted_files*
- Each of these contains file-path content-hash , related time stamps;

## Thumbnail generation


### Responsibilities

- Generates an Thumbnail for the file ir-respective of the file type.
- For each of the file type differently but the final output is a thumbnail of same size.
- The Thumbnails location is then added into the database to be viewed on the dashboard.
- ***Does snot run automatically always runs from the order of the [[TechTalk#Orchestration/Server Layer|Orchestrator]] ***
- Gets command from the Orchestrator ---> Generates Thumbnail ---> save the thumbnail ---> Save the location of the thumbnail to the databse.

### Working


#### Trigger

##### Through Watcher

- [[#File watcher/ingestion|File Watcher]] detects for *new_files* or *updated_files*.
- It updates the Orchestrator about it 
- Orchestrator commands Generator

##### Manual

- User can manually request for thumbnail re-creation

#### Inputs

- File Path + the content hash provided by Go 
- File Type to choose proper algorithm for thumbnail generation


#### Type 

- **Images** — decode → resize to a fixed small dimension (e.g. 256px long edge) → re-encode compressed (JPEG/WebP)
- **Videos** — extract one representative frame (a few seconds in, not frame 0 — avoids black/blank opening frames) → treat as an image from there
- **Documents** (PDF, docs) — render first page as an image → treat as an image from there
- **Audio** — *no real visual content* → use a standard waveform image as thumbnail

#### Flow
1. Either of this happens:
		- *new_file* or *update_files* detected by the [[#File watcher/ingestion|watcher]] and updated told to the Orchestrator.
		- Manually by the user 
 2. The Orchestrator sends request using the [[#Request Dispatch]]
3. **Generator Receives request** from Go — file path, content hash, type (per the Option A decision)
4. **Checks if a thumbnail already exists** for this file — via the `thumbnail_path` already on record for this file's SQLite row (Go could also just tell it "this is a fresh request, no need to check" vs "this is a re-request," but simplest is the generator checking itself)
5. **Decision branch:**
    - **No existing thumbnail** → proceed to generate (new file case)
    - **Existing thumbnail found, but hash differs from what's stored** → old thumbnail is stale (content changed) → proceed to regenerate, overwrite/replace the cached file
    - **Existing thumbnail found, hash matches** → nothing to do, this request shouldn't have fired (defensive check — catches a case where Go dispatched a job it didn't need to, e.g. a duplicate signal) → report back "already up to date," skip generation entirely
6. **Type dispatch** (image/video/document/audio) — only reached if step 3 determined generation is actually needed
7. **Generate** thumbnail
8. **Store** to filesystem cache
9. **Record** — write/update `thumbnail_path` + `generated_at` in SQLite
10. **Report completion** back to Go using a response containing some flags
	- format --> ***number_of_success_full_generations out of given***
	- data --> ***{file_path , content_hash , file_type , error_code ,error_reason }***
	- format + data gives the complete info about the generation 
	- data is always present, if no error occured then it is returned empty 
	- *format* + *data* both is a list of multiple files 
#### Output

- A thumbnail file on disk, in the filesystem cache
- An updated SQLite row pointing to it
-  Response back to Go using which follows some rules :
	- format --> ***number_of_success_full_generations out of given***
	- data --> ***{file_path , content_hash , file_type , error_code ,error_reason }***
	- format + data gives the complete info about the generation 
	- data is always present, if no error occured then it is returned empty 
	- *format* + *data* both is a list of multiple files 


## Metadata Manager

*This layer is responsible for **Extracting and Managing** Metadata from files*


### Responsibilities

- Extracts the Important metadata from the files without rich embeded Metadata
- Manages the Metadata in the sql lite database
- *Does NOT run automatically, always receive command from Orchestrator about what to do*
- Never touch thumbnails and embedding those are managed by other services 

### Working
 
#### Trigger
 
##### Through Watcher
- [[#File watcher/ingestion|Watcher]] detects either of  *new_files , moved_files , updated_files, deleted_files* --> Orchestrator uses the [[#Request Dispatch]] to send the request to the Metadata Manager.

##### Manual
 - User manually asks for re-extraction of the file/s folder/s metadata.

#### Inputs

- ***File_path*** + ***Content Hash*** + ***Type***

#### Type Dispatch

- **Images** — *EXIF (camera model, capture date, GPS coordinates, orientation, exposure settings)
- **Videos** — *duration, resolution, codec, frame rate, capture date if embedded
- **Documents** — *author, creation/modified date (if embedded in the file itself, distinct from filesystem dates), page count
- **Audio** — *duration, codec, embedded tags (artist/title, if present)
- **Files with no rich embedded metadata** — *fall back to basic filesystem-level info only (size, extension)

#### Output

- Updated SQLite row per file, populated with type-appropriate metadata fields
- Response to Go following the same format+data contract established for thumbnail generation


## Event Consumption

Refer [[TechTalk#Orchestration/Server Layer|Orchestrator]]

### Responsibilities

- Reading events from the [[#File watcher/ingestion|File Watcher]] and from direct User Input
- Passing the event/input to the Decision-Making layer
- Managing events so the same event does not get processed simultaneously more than once
- Organising the events for proper, ordered handling

### Working

#### Input

- Two types of input:
    - File Watcher
    - User Input

##### Managing File Watcher Input

- Watcher-sourced events arrive via Redis Streams, not a direct call — Event Consumption is a **consumer** on that stream, not a passive listener
- Reads (pulls) events off the stream as a member of a consumer group — this gives two things for free:
    - **Resume-on-restart** — if Go goes down mid-processing, un-acked events are still sitting in the stream and get re-claimed on startup, nothing is silently lost
    - **No double-processing** — a consumer group guarantees a given stream entry is only handed to one consumer at a time, which is what satisfies the "same event does not happen simultaneously" responsibility for this input source
- An entry is only marked processed (acked back to Redis) _after_ Decision-Making confirms successful receipt — not on read, on downstream ack (ties into Behaviour below)

##### Managing User Input

- User-sourced events arrive via direct REST call from the dashboard (manual actions — e.g. "regenerate thumbnail," "reprocess folder") — this is push, not pull, since there's no queue sitting between the dashboard and Go
- Because there's no stream/consumer-group mechanism here, in-flight de-duplication has to be handled explicitly — an in-memory (or SQLite-backed) "currently processing" marker keyed on the event's identity, checked before accepting a new request for something already in flight
- Once accepted, the request is normalized into the same internal event shape as a watcher-sourced event, so Decision-Making downstream doesn't need to know or care which of the two sources it came from

#### Behaviour

1. Detects who gave the input (File Watcher, User Input)
2. Passes the event/input to the Decision-Making layer
3. **ONLY** if the Decision-Making layer responds with a successful-received acknowledgment does it mark the event as sent and clear it from its own side — for File Watcher input this means acking the Redis Streams entry; for User Input this means clearing the in-flight marker

#### Output

- A single, source-agnostic event object handed to the Decision-Making layer, regardless of whether it originated from the Watcher or from User Input
- Event Consumption itself makes no decisions and takes no action beyond read → normalize → forward → wait-for-ack — same "reports, never decides" discipline as the Rust layer