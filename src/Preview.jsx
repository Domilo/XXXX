import React, { useEffect, useState, useRef, lazy, Suspense } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FolderOpen,
  RotateCcw,
  FileQuestion,
} from "lucide-react";
const Pdf = lazy(() => import("./Pdf"));
const Model = lazy(() => import("./Model"));
export const media = (f) => "vault://file/" + f.id + "?v=" + f.mtime;
export function Preview({ file: f, close, step, position }) {
  const [failed, fail] = useState(false),
    [text, setText] = useState(""),
    [scale, zoom] = useState(1),
    [offset, move] = useState([0, 0]);
  const start = useRef();
  const error = () => fail(true);
  const src = media(f);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") close();
      if (
        e.target.isContentEditable ||
        e.target.matches("input,button,video,audio")
      )
        return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.code === "Space") {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step]);
  useEffect(() => {
    if (f.type === "text") window.vault.read(f.id).then(setText, error);
    if (f.type === "font") {
      const font = new FontFace("sample" + f.id, "url(" + src + ")");
      font.load().then((face) => document.fonts.add(face), error);
      return () => document.fonts.delete(font);
    }
  }, []);
  const change = (n) => {
    zoom(Math.max(0.25, Math.min(8, scale * n)));
  };
  const fallback = (
    <div className="noPreview">
      <FileQuestion size={42} />
      <h3>{f.missing ? "文件已离线" : "此格式暂时无法预览"}</h3>
      <button onClick={() => window.vault.reveal(f.id)}>
        <FolderOpen />
        定位原文件
      </button>
    </div>
  );
  let body = fallback;
  if (!failed && !f.missing) {
    if (f.type === "image")
      body = (
        <div
          className="pan"
          onWheel={(e) => change(e.deltaY > 0 ? 0.88 : 1.14)}
          onDoubleClick={() => {
            zoom(1);
            move([0, 0]);
          }}
          onPointerDown={(e) => {
            start.current = [e.clientX - offset[0], e.clientY - offset[1]];
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (start.current)
              move([
                e.clientX - start.current[0],
                e.clientY - start.current[1],
              ]);
          }}
          onPointerUp={() => (start.current = null)}
        >
          <img
            src={src}
            draggable={false}
            style={{
              transform:
                "translate(" +
                offset[0] +
                "px," +
                offset[1] +
                "px) scale(" +
                scale +
                ")",
            }}
            onError={error}
          />
        </div>
      );
    if (f.type === "video")
      body = <video src={src} controls autoPlay onError={error} />;
    if (f.type === "audio")
      body = <audio src={src} controls autoPlay onError={error} />;
    if (f.type === "text") body = <pre>{text}</pre>;
    if (f.ext === "pdf") body = <Pdf src={src} error={error} />;
    if (["obj", "stl"].includes(f.ext) && f.bytes < 80000000)
      body = <Model src={src} ext={f.ext} error={error} />;
    if (f.type === "font")
      body = (
        <div
          contentEditable
          suppressContentEditableWarning
          className="type"
          style={{ fontFamily: "sample" + f.id }}
        >
          栖集 · 灵感在此相遇
          <br />
          The quick brown fox <br />
          jumps over the lazy dog.
          <br />
          0123456789
        </div>
      );
  }
  return (
    <div className="viewer">
      <header>
        <b>
          {f.name}.{f.ext}
        </b>
        <span>{position}</span>
        <div className="fill" />
        <button title="定位原文件" onClick={() => window.vault.reveal(f.id)}>
          <FolderOpen />
        </button>
        <button title="关闭 (Esc)" onClick={close}>
          <X />
        </button>
      </header>
      <div className="stage">
        <Suspense fallback="正在载入…">{body}</Suspense>
      </div>
      <footer>
        <button onClick={() => step(-1)} title="上一项">
          <ChevronLeft />
        </button>
        {f.type === "image" && (
          <>
            <button onClick={() => change(0.8)}>
              <ZoomOut />
            </button>
            {Math.round(scale * 100)}%
            <button onClick={() => change(1.25)}>
              <ZoomIn />
            </button>
            <button
              title="复位"
              onClick={() => {
                zoom(1);
                move([0, 0]);
              }}
            >
              <RotateCcw />
            </button>
          </>
        )}
        <button onClick={() => step(1)} title="下一项">
          <ChevronRight />
        </button>
      </footer>
    </div>
  );
}
