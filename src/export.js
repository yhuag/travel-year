// PNG and video export straight from the preview canvas.
// These only make the file; main.js decides how to hand it to the person
// (a plain download on a computer, a save sheet on a phone).

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function makeImage(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

// Records whatever is drawn on the canvas from now until finish() is called.
// MP4 where the browser can encode it (Safari, recent Chrome), WebM otherwise.
// With an audio track the file carries sound, in the formats that can hold both.
export function recordVideo(canvas, fps = 30, audio = null) {
  const types = audio
    ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
    : ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!mimeType) throw new Error('MediaRecorder is not available');
  const stream = canvas.captureStream(fps);
  if (audio) stream.addTrack(audio);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000, ...(audio ? { audioBitsPerSecond: 128_000 } : {}) });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start();
  return {
    ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm',
    // Resolves with the recording, or null when keep is false.
    finish(keep) {
      return new Promise((resolve) => {
        recorder.onstop = () => {
          recorder.stream.getTracks().forEach((t) => t.stop());
          resolve(keep ? new Blob(chunks, { type: mimeType.split(';')[0] }) : null);
        };
        recorder.stop();
      });
    },
  };
}
