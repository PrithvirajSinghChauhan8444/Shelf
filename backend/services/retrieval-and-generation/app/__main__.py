from __future__ import annotations

from .config import Settings
from .server import create_server


def main() -> None:
    settings = Settings.from_env()
    server = create_server(settings)
    host, port = server.server_address[:2]
    print(f"retrieval-and-generation listening on http://{host}:{port} (provider={settings.provider})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
