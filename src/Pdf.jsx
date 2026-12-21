import React, { useRef, useEffect, useState } from "react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = worker;
export default function Pdf({ src, error }) {
  const canvas = useRef(),
    [doc, set] = useState(null),
    [page, go] = useState(1);
  useEffect(() => {
    let alive = true,
      task;
    fetch(src)
      .then((r) => r.arrayBuffer())
      .then((data) => {
        if (!alive) return;
        task = getDocument({ data, isEvalSupported: false });
        return task.promise.then(set);
      })
      .catch(() => alive && error());
    return () => {
      alive = false;
      task?.destroy();
    };
  }, []);
  useEffect(() => {
    if (!doc) return;
    let alive = true,
      job;
    doc
      .getPage(page)
      .then((p) => {
        if (!alive) return;
        const base = p.getViewport({ scale: 1 }),
          viewport = p.getViewport({
            scale: 1800 / Math.max(base.width, base.height),
          });
        canvas.current.width = viewport.width;
        canvas.current.height = viewport.height;
        job = p.render({ canvas: canvas.current, viewport });
        return job.promise;
      })
      .catch(() => alive && error());
    return () => {
      alive = false;
      job?.cancel();
    };
  }, [doc, page]);
  return (
    <div className="pdf">
      <canvas ref={canvas} />
      {doc && (
        <div>
          <button disabled={page === 1} onClick={() => go(page - 1)}>
            上一页
          </button>{" "}
          {page} / {doc.numPages}{" "}
          <button disabled={page === doc.numPages} onClick={() => go(page + 1)}>
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
