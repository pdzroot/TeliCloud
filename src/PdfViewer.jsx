import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

function PdfPage({ pdfDoc, pageNumber, scale }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch (_) {
        // Ignore cancelled render tasks
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try { renderTask.cancel(); } catch (_) {}
      }
    };
  }, [pdfDoc, pageNumber, scale]);

  return (
    <div className="pdf-page-wrap">
      <canvas ref={canvasRef} className="pdf-canvas" />
      <span className="pdf-page-badge">{pageNumber}</span>
    </div>
  );
}

export default function PdfViewer({ url, fileName }) {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let loadedDoc = null;

    setLoading(true);
    setError('');
    setPdfDoc(null);
    setNumPages(0);

    (async () => {
      try {
        const res = await fetch(url);
        const data = await res.arrayBuffer();
        if (cancelled) return;

        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(data) });
        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          loadedDoc.destroy();
          return;
        }

        const firstPage = await loadedDoc.getPage(1);
        const baseViewport = firstPage.getViewport({ scale: 1 });
        const containerWidth = Math.max(280, Math.min(window.innerWidth - 28, 760));
        const fitScale = Math.max(0.6, Math.min(2.0, containerWidth / baseViewport.width));

        setScale(fitScale);
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Could not render this PDF inside the viewer.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (loadedDoc) {
        try { loadedDoc.destroy(); } catch (_) {}
      }
    };
  }, [url]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', color: '#cbd5e1', padding: 24 }}>
        <div className="viewer-spinner" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>Rendering PDF pages...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="apk-preview" style={{ maxWidth: 340 }}>
        <h3 style={{ fontSize: 16, marginBottom: 8 }}>{fileName || 'PDF Document'}</h3>
        <p style={{ color: '#dc2626', fontSize: 13 }}>{error}</p>
        <p className="helper" style={{ marginTop: 10 }}>
          Tap <strong>Download</strong> below to open it in an external PDF reader.
        </p>
      </div>
    );
  }

  return (
    <div className="pdf-viewer-shell">
      <div className="pdf-toolbar">
        <span className="pdf-toolbar-count">{numPages} {numPages === 1 ? 'Page' : 'Pages'}</span>
        <div className="pdf-toolbar-actions">
          <button
            className="pdf-zoom-btn"
            onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.2).toFixed(2))))}
            aria-label="Zoom out"
          >
            <ZoomOut size={16} />
          </button>
          <span className="pdf-zoom-label">{Math.round(scale * 100)}%</span>
          <button
            className="pdf-zoom-btn"
            onClick={() => setScale((s) => Math.min(3, Number((s + 0.2).toFixed(2))))}
            aria-label="Zoom in"
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>
      <div className="pdf-pages-scroll">
        {pdfDoc && Array.from({ length: numPages }, (_, i) => (
          <PdfPage key={i + 1} pdfDoc={pdfDoc} pageNumber={i + 1} scale={scale} />
        ))}
      </div>
    </div>
  );
}
