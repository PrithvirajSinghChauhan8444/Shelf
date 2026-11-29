package events

import "context"

// Handler receives validated events in order. It returns nil only when the
// event has been successfully handed to decision-making, which is when the
// stream entry may be acknowledged.
type Handler interface {
	HandleEvent(ctx context.Context, event Event) error
}

// Consumer reads events from Redis Streams (file-monitoring input) as part of
// a consumer group or from direct REST calls (user input), normalizes them
// into Event, and forwards them to a Handler.
//
// The Redis Streams implementation and in-flight user-request de-duplication
// are the next milestone; this interface fixes the boundary.
type Consumer interface {
	Consume(ctx context.Context, handler Handler) error
}
