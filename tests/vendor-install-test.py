#!/usr/bin/env python3
"""Offline test of vendor installation mechanics with synthetic bytes, not real Three.js."""
import importlib.util
import tempfile
from pathlib import Path
from unittest import mock
import unittest
spec=importlib.util.spec_from_file_location('fetch_vendor',Path(__file__).resolve().parents[1]/'scripts/fetch_vendor.py')
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
class VendorInstallTest(unittest.TestCase):
    def test_verified_swap_and_corrupt_download(self):
        payload={'module.js':b'test module\n','LICENSE':b'test license\n'}
        pin={'files':{n:{'bytes':len(b),'gitBlobSha1':v.git_blob_sha(b),'url':n} for n,b in payload.items()}}
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(v,'VENDOR',Path(tmp)),mock.patch.object(v,'THREE_PIN',pin):
            target=v.VENDOR/'three';target.mkdir();(target/'old').write_bytes(b'old')
            with mock.patch.object(v,'fetch',side_effect=lambda n: payload[n] if n=='module.js' else b'invalid'):
                with self.assertRaises(RuntimeError):v.replace_folder('three',v.fetch_three)
            self.assertEqual((target/'old').read_bytes(),b'old')
            self.assertEqual(sorted(p.name for p in v.VENDOR.iterdir()),['three'])
            with mock.patch.object(v,'fetch',side_effect=lambda n: payload[n]):v.replace_folder('three',v.fetch_three)
            v.verify_three(target);self.assertFalse((target/'old').exists())
            (target/'LICENSE').write_bytes(b'invalid')
            with self.assertRaises(RuntimeError):v.verify_three(target)
if __name__=='__main__':unittest.main()
