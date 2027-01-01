import os
import unittest
from unittest.mock import patch

from app.config import Settings


class ConfigTests(unittest.TestCase):
    def test_from_env_uses_default_port_when_unset(self) -> None:
        env = {name: env_value for name, env_value in os.environ.items() if name != "PORT"}
        with patch.dict(os.environ, env, clear=True):
            self.assertEqual(Settings.from_env().port, 7200)

    def test_from_env_accepts_valid_port_boundaries(self) -> None:
        for raw_port, expected in (("1", 1), ("7200", 7200), ("65535", 65535)):
            with self.subTest(port=raw_port):
                with patch.dict(os.environ, {"PORT": raw_port}):
                    self.assertEqual(Settings.from_env().port, expected)

    def test_from_env_rejects_invalid_port_values(self) -> None:
        invalid_ports = ("", "abc", "80.5", "0", "-1", "65536", "99999")
        for raw_port in invalid_ports:
            with self.subTest(port=raw_port):
                with patch.dict(os.environ, {"PORT": raw_port}):
                    with self.assertRaisesRegex(ValueError, "PORT"):
                        Settings.from_env()


if __name__ == "__main__":
    unittest.main()
