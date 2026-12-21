import tempfile
import unittest
from pathlib import Path
from server import SpeechStore, RequestError, validate, VOICES, CHIRP3_NAMES, google_synthesize
from html.parser import HTMLParser
from unittest.mock import Mock, patch
from types import SimpleNamespace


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

    def test_chirp_voice_allowlist_and_locale(self):
        self.assertEqual(len(CHIRP3_NAMES), 30)
        self.assertEqual(len(VOICES), 34)
        for name in CHIRP3_NAMES:
            voice = f"fr-FR-Chirp3-HD-{name}"
            self.assertEqual(validate({**self.data(), "voice":voice}), ("Bonjour",voice,.9))
        for voice in ("fr-CA-Chirp3-HD-Kore", "fr-FR-Chirp3-HD-Unknown", [], None):
            with self.assertRaises(RequestError):
                validate({**self.data(), "voice":voice})

    def test_voice_choices_match_server_allowlist(self):
        class Options(HTMLParser):
            def __init__(self):
                super().__init__()
                self.voices = []
            def handle_starttag(self, tag, attrs):
                value = dict(attrs).get("value", "")
                if tag == "option" and value.startswith("fr-"):
                    self.voices.append(value)
        parser = Options()
        parser.feed((Path(__file__).resolve().parent.parent / "extension" / "popup.html").read_text())
        self.assertEqual(set(parser.voices), VOICES)
        self.assertEqual(len(parser.voices), len(VOICES))

    def test_chirp_voice_cache_and_shared_quota(self):
        neural = self.data()
        chirp = {**neural, "voice":"fr-FR-Chirp3-HD-Kore"}
        self.assertFalse(self.store.speak(neural)[1])
        self.assertFalse(self.store.speak(chirp)[1])
        self.assertTrue(self.store.speak(chirp)[1])
        self.assertEqual(len(self.calls), 2)
        with self.assertRaises(RequestError) as e:
            self.store.speak({**chirp, "rate":1.0})
        self.assertEqual(e.exception.status, 429)

    def test_google_chirp_request_preserves_fr_fr_mp3_rate(self):
        client = Mock()
        client.synthesize_speech.return_value = SimpleNamespace(audio_content=b"mp3")
        fake_tts = SimpleNamespace(
            TextToSpeechClient=lambda:client,
            SynthesisInput=lambda **kwargs:kwargs,
            VoiceSelectionParams=lambda **kwargs:kwargs,
            AudioConfig=lambda **kwargs:kwargs,
            AudioEncoding=SimpleNamespace(MP3="MP3"),
        )
        with patch.dict("sys.modules", {"google":SimpleNamespace(cloud=SimpleNamespace(texttospeech=fake_tts)), "google.cloud":SimpleNamespace(texttospeech=fake_tts)}):
            self.assertEqual(google_synthesize("Bonjour", "fr-FR-Chirp3-HD-Kore", .85), b"mp3")
        client.synthesize_speech.assert_called_once_with(
            input={"text":"Bonjour"},
            voice={"language_code":"fr-FR", "name":"fr-FR-Chirp3-HD-Kore"},
            audio_config={"audio_encoding":"MP3", "speaking_rate":.85},
            timeout=20,
        )

    def test_persistence(self):
        self.store.speak(self.data())
        new=SpeechStore(Path(self.tmp.name),lambda *_: self.fail("unexpected paid request"),limit=15)
        self.assertTrue(new.speak(self.data())[1])


if __name__ == "__main__":
    unittest.main()
