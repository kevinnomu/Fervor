"""A missed release must never leave a sizing gesture attached to a hover."""
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class MoldDrag(unittest.TestCase):
    def test_interrupted_releases(self):
        subprocess.run(['node', '-e', """
            const assert = require('node:assert/strict');
            global.window = new EventTarget();
            global.document = new EventTarget();
            require('./studio/modules/mold-gestures.js');
            function send(target, type, values) {
              target.dispatchEvent(Object.assign(new Event(type), values));
            }
            for (const end of ['pointerup','pointercancel','lostpointercapture','blur','visibilitychange','hover']) {
              let capture, completions = 0;
              const node = new EventTarget();
              node.setPointerCapture = id => capture = id;
              node.hasPointerCapture = id => capture === id;
              node.releasePointerCapture = () => capture = null;
              window.MoldGestures.capture(node, {pointerId:7,button:0}, () => completions++);
              send(window, 'pointerup', {pointerId:3});
              send(window, 'pointermove', {pointerId:7,buttons:1});
              assert.equal(completions, 0, end);
              if (end === 'hover') send(window, 'pointermove', {pointerId:7,buttons:0});
              else if (end === 'visibilitychange') {
                document.hidden = true;
                send(document, end, {});
              } else send(end === 'lostpointercapture' ? node : window, end, {pointerId:7});
              send(window, 'pointerup', {pointerId:7});
              assert.equal(capture, null, end);
              assert.equal(completions, 1, end);
            }
            const svg = new EventTarget();
            svg.setPointerCapture = () => {throw new DOMException('capture unavailable','NotFoundError');};
            svg.hasPointerCapture = () => false;
            let moved = 0, ended = 0;
            const press = {pointerId:4,button:0};
            const track = () => window.MoldGestures.capture(svg,press,()=>ended++,()=>moved++);
            track();
            send(window,'pointermove',{pointerId:4,pointerType:'touch',buttons:0});
            assert.equal(moved,1);
            send(window,'pointerdown',press);
            assert.equal(ended,1);
            track();
            send(window,'pointermove',{pointerId:4,pointerType:'mouse',buttons:1});
            send(window,'pointerup',press);
            send(window,'pointermove',{pointerId:4,pointerType:'mouse',buttons:0});
            assert.equal(moved,2);
            assert.equal(ended,2);
        """], cwd=ROOT, check=True)
