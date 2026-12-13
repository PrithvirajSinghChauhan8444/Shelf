import unittest

from app.providers import CloudApiProvider, CpuProvider, LocalLlmProvider, create_provider


class ProviderTests(unittest.TestCase):
    def test_factory_returns_configured_provider(self) -> None:
        self.assertIsInstance(create_provider("cpu"), CpuProvider)
        self.assertIsInstance(create_provider("LOCAL"), LocalLlmProvider)
        self.assertIsInstance(create_provider("cloud"), CloudApiProvider)

    def test_unknown_provider_raises_value_error(self) -> None:
        with self.assertRaises(ValueError):
            create_provider("does-not-exist")

    def test_scaffold_provider_methods_are_explicitly_unimplemented(self) -> None:
        provider = create_provider("cpu")
        with self.assertRaises(NotImplementedError):
            provider.embed(["hello"])
        with self.assertRaises(NotImplementedError):
            provider.generate("hello", [])


if __name__ == "__main__":
    unittest.main()
