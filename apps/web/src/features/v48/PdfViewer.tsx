import { useEffect, useRef, useState } from "react";
import type {
  PDFDocumentProxy,
  PDFDocumentLoadingTask,
  RenderTask,
} from "pdfjs-dist";
import { ErrorBox } from "./ui";

function PdfPage({
  document,
  page,
}: {
  document: PDFDocumentProxy;
  page: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    let task: RenderTask | undefined;
    document
      .getPage(page)
      .then((source) => {
        if (!active || !ref.current) return;
        const viewport = source.getViewport({ scale: 1 });
        const scale = Math.min(
          2,
          1400 / Math.max(viewport.width, viewport.height),
        );
        const rendered = source.getViewport({ scale });
        const canvas = ref.current;
        canvas.width = Math.ceil(rendered.width);
        canvas.height = Math.ceil(rendered.height);
        task = source.render({ canvas, viewport: rendered });
        return task.promise;
      })
      .then(() => active && setReady(true))
      .catch((e) => {
        if (active && e.name !== "RenderingCancelledException")
          setError(
            "Não foi possível renderizar esta página. O original pode ser baixado.",
          );
      });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [document, page]);
  return (
    <div className="pdf-sheet">
      <ErrorBox error={error} />
      {!ready && !error && <p>Preparando página…</p>}
      <canvas
        ref={ref}
        aria-label={`Página ${page} do documento`}
        data-ready={ready ? "true" : "false"}
      />
    </div>
  );
}

export function PdfViewer({ url }: { url: string }) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let loading: PDFDocumentLoadingTask | undefined;
    import("pdfjs-dist")
      .then((pdf) => {
        if (!active) return;
        pdf.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        loading = pdf.getDocument({
          url,
          withCredentials: true,
          disableRange: true,
          disableStream: true,
          maxImageSize: 16_000_000,
          cMapUrl: "/assets/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/assets/pdfjs/standard_fonts/",
          wasmUrl: "/assets/pdfjs/wasm/",
        });
        return loading.promise;
      })
      .then((doc) => {
        if (active && doc) setDocument(doc);
      })
      .catch((e) => {
        if (active)
          setError(
            e.name === "PasswordException"
              ? "Este PDF exige senha. Baixe e abra o original com sua senha para conferir."
              : "Não foi possível abrir a prévia. Baixe o original para conferir.",
          );
      });
    return () => {
      active = false;
      loading?.destroy();
    };
  }, [url]);
  return (
    <div className="pdf-viewer">
      <ErrorBox error={error} />
      {document ? (
        <>
          <div className="pdf-controls">
            <button
              className="secondary small"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ← Anterior
            </button>
            <label>
              Página{" "}
              <select
                aria-label="Página do original"
                value={page}
                onChange={(e) => setPage(Number(e.target.value))}
              >
                {Array.from({ length: document.numPages }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>{" "}
              de {document.numPages}
            </label>
            <button
              className="secondary small"
              disabled={page >= document.numPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima →
            </button>
          </div>
          <PdfPage key={page} document={document} page={page} />
        </>
      ) : (
        !error && <p className="padded">Abrindo original verificado…</p>
      )}
    </div>
  );
}
