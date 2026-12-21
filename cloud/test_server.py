import tempfile
import unittest
from pathlib import Path
from server import SpeechStore, RequestError, validate


class SpeechTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.calls = []
        def synth(text, voice, rate):
            self.calls.append((text,voice,rate))
            return b"mock-mp3"
        self.store = SpeechStore(Path(self.tmp.name), synth, limit=15)

    def tearDown(self):
        self.tmp.cleanup()

    def data(self, text="Bonjour", rate=.9):
        return {"text":text,"voice":"fr-FR-Neural2-A","rate":rate}

    def test_cache(self):
        self.assertEqual(self.store.speak(self.data()), (b"mock-mp3",False))
        self.assertEqual(self.store.speak(self.data()), (b"mock-mp3",True))
        self.assertEqual(len(self.calls),1)

    def test_rate_cache_key(self):
        self.store.speak(self.data())
        self.store.speak(self.data(rate=1))
        self.assertEqual(len(self.calls),2)

    def test_quota(self):
        self.store.speak(self.data("Bonjour"))
        with self.assertRaises(RequestError) as e:
            self.store.speak(self.data("Bonjour encore"))
        self.assertEqual(e.exception.status,429)
        self.assertTrue(self.store.speak(self.data())[1])
        self.assertEqual(len(self.calls),1)

    def test_validate(self):
        for d in [None, {}, self.data(" "), self.data("a"*1001), self.data(rate=3), {**self.data(), "voice":"unknown"}]:
            with self.assertRaises(RequestError): validate(d)

    def test_persistence(self):
        self.store.speak(self.data())
        new=SpeechStore(Path(self.tmp.name),lambda *_: self.fail("unexpected paid request"),limit=15)
        self.assertTrue(new.speak(self.data())[1])


if __name__ == "__main__":
    unittest.main()
