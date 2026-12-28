// PNG and video export straight from the preview canvas.

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function downloadImage(canvas, name) {
  return new Promise((resolve) => canvas.toBlob((blob) => { save(blob, name); resolve(); }, 'image/png'));
}

// Records whatever is drawn on the canvas from now until finish() is called.
// MP4 where the browser can encode it (Safari, recent Chrome), WebM otherwise.
export function recordVideo(canvas, fps = 30) {
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!mimeType) throw new Error('MediaRecorder is not available');
  const recorder = new MediaRecorder(canvas.captureStream(fps), { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start();
  return {
    ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm',
    // Pass a file name to save, or null to throw the recording away.
    finish(name) {
      return new Promise((resolve) => {
        recorder.onstop = () => {
          recorder.stream.getTracks().forEach((t) => t.stop());
          if (name) save(new Blob(chunks, { type: mimeType.split(';')[0] }), name);
          resolve(Boolean(name));
        };
        recorder.stop();
      });
    },
  };
}
