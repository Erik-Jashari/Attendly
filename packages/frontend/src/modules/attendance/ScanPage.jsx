import { useEffect, useRef, useState } from 'react';
import { sendScan } from './attendance-api.js';
import { createQrReader } from './qr-reader.js';
import './ScanPage.css';

const STATUS_TEXT = { PRESENT: 'Prezenca u shënua.', LATE: 'U shënuat me vonesë.' };
const MESSAGE_CLASS = { true: 'alert-ok', false: 'alert-error' };

export default function ScanPage() {
  const videoRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState(null);
  const [manualToken, setManualToken] = useState('');

  async function submit(token) {
    setScanning(false);
    setMessage({ text: 'Duke dërguar…' });
    try {
      const record = await sendScan(token);
      setMessage({ ok: true, text: STATUS_TEXT[record.status] });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  // Camera runs only while `scanning` is true; the cleanup always releases it.
  useEffect(() => {
    if (!scanning) return undefined;
    let stopped = false;
    let stream;
    let timer;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) return stream.getTracks().forEach((track) => track.stop());
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const readQr = createQrReader();
        const tick = async () => {
          const code = await readQr(video).catch(() => null);
          if (stopped) return;
          if (code) submit(code);
          else timer = setTimeout(tick, 200);
        };
        tick();
      } catch {
        if (stopped) return;
        setScanning(false);
        setMessage({ ok: false, text: 'Kamera nuk mund të hapet. Lejoni qasjen në kamerë.' });
      }
    }
    start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scanning]);

  function handleManualSubmit(event) {
    event.preventDefault();
    if (manualToken.trim()) submit(manualToken.trim());
  }

  return (
    <section className="sp-page">
      <h2>Skano kodin QR</h2>

      <div className="card sp-card">
        <button
          type="button"
          className="sp-camera"
          onClick={() => {
            setMessage(null);
            setScanning(!scanning);
          }}
        >
          {scanning ? 'Ndalo kamerën' : 'Hap kamerën'}
        </button>
        {scanning && <video ref={videoRef} className="sp-video" muted playsInline />}

        <p className="muted sp-or">Ose shkruani kodin që shfaqet poshtë QR-së:</p>
        <form className="sp-manual" onSubmit={handleManualSubmit}>
          <input aria-label="Kodi" value={manualToken} onChange={(e) => setManualToken(e.target.value)} />
          <button type="submit">Dërgo</button>
        </form>

        {message && (
          <p role="status" className={`alert ${MESSAGE_CLASS[String(message.ok)] ?? ''}`}>
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
