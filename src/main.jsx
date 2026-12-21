import React, { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LibraryBig,
  Heart,
  Tags,
  Star,
  Layers3,
  Settings2,
  HardDrive,
  FolderPlus,
  Search,
  Plus,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  Columns3,
  List,
  ArrowDownWideNarrow,
  RefreshCw,
  PanelRight,
  Folder,
  FolderOpen,
  Copy,
  X,
  Check,
  Play,
  Music,
  Box,
  FileText,
  Image,
  Type,
  Film,
  Trash2,
  DatabaseBackup,
  CloudOff,
  BookImage,
  FolderSearch,
  Tag,
  Maximize2,
  CheckSquare,
} from "lucide-react";
import logo from "../icon.svg";
import { Preview } from "./Preview";
import "./style.css";
const api = window.vault;
const kinds = {
  all: "全部",
  image: "图片",
  video: "视频",
  audio: "音频",
  model: "模型",
  text: "文本",
  document: "文档",
  font: "字体",
};
const icons = {
  image: Image,
  video: Film,
  audio: Music,
  model: Box,
  text: FileText,
  document: FileText,
  font: Type,
};
const sizes = (n) =>
  n >= 1048576
    ? (n / 1048576).toFixed(1) + " MB"
    : n >= 1024
      ? Math.round(n / 1024) + " KB"
      : n + " B";
const each = (values) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b, "zh"));
const colors = [
  "#d65247",
  "#ea964a",
  "#d5b745",
  "#60a05f",
  "#48a9a2",
  "#558dd3",
  "#8565bb",
  "#d67ba1",
  "#303138",
  "#929393",
  "#f7f7f7",
];
const hue = (hex) => {
  const [r, g, b] = hex.match(/\w\w/g).map((v) => parseInt(v, 16));
  const l = Math.max(r, g, b),
    s = l - Math.min(r, g, b);
  if (l < 57) return -1;
  if (s < 30) return l > 215 ? -3 : -2;
  return (
    Math.round(
      (180 * Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)) / Math.PI + 360,
    ) % 360
  );
};
const near = (a, b) =>
  a < 0 || b < 0
    ? a === b
    : Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) <= 24;
function Btn({ title, icon: Icon, active, onClick, children, ...p }) {
  return (
    <button
      title={title}
      aria-label={title}
      className={active ? "active" : ""}
      onClick={onClick}
      {...p}
    >
      {Icon && <Icon />}
      {children}
    </button>
  );
}
function Nav({ text, icon: Icon, count, active, onClick, color }) {
  return (
    <button
      className={"nav " + (active ? "active" : "")}
      onClick={onClick}
      title={text}
    >
      {Icon ? <Icon /> : <i style={{ background: color }} />}
      <span>{text}</span>
      <small>{count}</small>
    </button>
  );
}
function Thumb({ f }) {
  const [failed, set] = useState(false);
  const Icon = icons[f.type];
  return (
    <div
      className={"thumb " + f.type}
      style={{ "--ratio": f.w && f.h ? f.w / f.h : 1.35 }}
    >
      {f.ready && !failed ? (
        <img
          draggable="false"
          src={"vault://thumb/" + f.id + "?m=" + f.mtime}
          loading="lazy"
          onError={() => set(true)}
        />
      ) : (
        <div className="placeholder">
          <Icon />
          {f.ext.toUpperCase()}
        </div>
      )}
      {f.type === "video" && <Play className="play" />}
      {f.missing ? (
        <span className="offline">
          <CloudOff /> 离线
        </span>
      ) : null}
    </div>
  );
}
function Notes({ file, save }) {
  const [note, set] = useState(file.note);
  return (
    <>
      <div className="between">
        备注
        {note !== file.note && (
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => save(note)}
          >
            保存
          </button>
        )}
      </div>
      <textarea
        placeholder="记录灵感、来源或提示词…"
        value={note}
        onChange={(e) => set(e.target.value)}
        onBlur={() => {
          if (note !== file.note) save(note);
        }}
      />
    </>
  );
}
function Details({ items, roots, edit, close, albums, view, copy }) {
  const f = items[0],
    single = items.length === 1;
  const root = roots.find((r) => r.id === f.root);
  const full = root.path.replace(/[\\/]$/, "") + "\\" + f.rel;
  const allFav = items.every((x) => x.favorite);
  const common = (key) =>
    f[key].filter((v) => items.every((x) => x[key].includes(v)));
  const [tag, setTag] = useState(""),
    [album, setAlbum] = useState("");
  function form(key, title, value, set) {
    const add = () => {
      const values = value
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (values.length) edit({ ["add" + key]: values });
      set("");
    };
    return (
      <section>
        <div className="caption">{title}</div>
        <div className="chips">
          {common(key).map((v) => (
            <button
              key={v}
              onClick={() => edit({ ["remove" + key]: [v] })}
              title={"移除 " + v}
            >
              {v}
              <X />
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            list={key === "albums" ? "albums" : undefined}
            placeholder={
              key === "tags" ? "加标签，用逗号分隔" : "选择或新建合集"
            }
            value={value}
            onChange={(e) => set(e.target.value)}
          />
          <button title={"添加" + title}>
            <Plus />
          </button>
        </form>
      </section>
    );
  }
  return (
    <aside className="detail">
      <div className="between">
        <strong>
          {single ? "资源详情" : "已选择 " + items.length + " 项"}
        </strong>
        <Btn title="关闭详情" icon={X} onClick={close} />
      </div>
      {single ? (
        <>
          <button className="hero" onClick={view}>
            <Thumb f={f} />
            <Maximize2 />
          </button>
          <b>
            {f.name}.{f.ext}
          </b>
        </>
      ) : (
        <p>批量编辑所选资源。下方显示共同标签和合集。</p>
      )}
      <div className="ratings">
        {[1, 2, 3, 4, 5].map((n) => (
          <Btn
            key={n}
            title={n + " 星"}
            icon={Star}
            active={items.every((x) => x.rating >= n)}
            onClick={() =>
              edit({ rating: items.every((x) => x.rating === n) ? 0 : n })
            }
          />
        ))}
        <div className="fill" />
        <Btn
          title="收藏"
          icon={Heart}
          active={allFav}
          onClick={() => edit({ favorite: !allFav })}
        />
      </div>
      {single && f.colors.length > 0 && (
        <div className="palette">
          {f.colors.map((c) => (
            <button
              key={c}
              title={"复制 " + c}
              style={{ background: c }}
              onClick={() => copy(c)}
            />
          ))}
        </div>
      )}
      {form("tags", "标签", tag, setTag)}
      {form("albums", "合集", album, setAlbum)}
      <datalist id="albums">
        {albums.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </datalist>
      {single && (
        <>
          <section>
            <Notes file={f} save={(note) => edit({ note })} />
          </section>
          <section>
            {f.w > 0 && (
              <p>
                尺寸　{f.w} × {f.h} px
              </p>
            )}
            <p>大小　{sizes(f.bytes)}</p>
            <p>修改　{new Date(f.mtime).toLocaleString("zh-CN")}</p>
            <p className="path">{full}</p>
            <div className="row">
              <Btn
                title="在资源管理器中显示"
                icon={FolderOpen}
                onClick={() => api.reveal(f.id)}
              >
                定位文件
              </Btn>
              <Btn title="复制路径" icon={Copy} onClick={() => copy(full)}>
                路径
              </Btn>
            </div>
          </section>
        </>
      )}
    </aside>
  );
}

function Branch({ nodes, choose, scope, id }) {
  const [opened, toggle] = useState(null);
  return (
    <div className="tree">
      {[...nodes]
        .sort(([a], [b]) => a.localeCompare(b, "zh", { numeric: true }))
        .map(([name, node]) => (
          <React.Fragment key={name}>
            <div className="treeLine">
              {node.children.size > 0 ? (
                <Btn
                  title={opened === name ? "折叠" : "展开"}
                  icon={opened === name ? ChevronDown : ChevronRight}
                  onClick={() => toggle(opened === name ? null : name)}
                />
              ) : (
                <Folder />
              )}
              <Nav
                text={name}
                count={node.n}
                active={scope[2] === id && scope[3] === node.path}
                onClick={() => {
                  toggle(name);
                  choose(["root", name, id, node.path]);
                }}
              />
            </div>
            {opened === name && node.children.size > 0 && (
              <Branch
                nodes={node.children}
                scope={scope}
                choose={choose}
                id={id}
              />
            )}
          </React.Fragment>
        ))}
    </div>
  );
}
function App() {
  const [data, setData] = useState({ files: [], roots: [] }),
    [query, search] = useState(""),
    [kind, type] = useState("all"),
    [scope, select] = useState(["all", "全部资源"]),
    [sort, order] = useState("added"),
    [mode, layout] = useState(localStorage.mode || "grid"),
    [width, resize] = useState(Number(localStorage.width) || 215);
  const [picked, pick] = useState([]),
    [viewer, preview] = useState(null),
    [filters, filter] = useState(false),
    [color, tint] = useState(""),
    [min, rate] = useState(0),
    [ext, format] = useState(""),
    [orient, shape] = useState(""),
    [settings, manage] = useState(false),
    [confirm, ask] = useState(null);
  const [busy, working] = useState(""),
    [toast, notify] = useState(""),
    [dragging, drag] = useState(false),
    [limit, more] = useState(80),
    [expanded, expand] = useState(false),
    [batch, multi] = useState(false);
  const input = useRef(),
    area = useRef(),
    timer = useRef(),
    anchor = useRef(),
    sentinel = useRef();
  function say(msg) {
    notify(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3600);
  }
  function merge(rows) {
    const map = new Map(rows.map((r) => [r.id, r]));
    setData((d) => ({
      ...d,
      files: d.files.map((f) =>
        map.has(f.id) ? { ...f, ...map.get(f.id) } : f,
      ),
    }));
  }
  async function reload() {
    setData(await api.list());
  }
  async function run(fn, msg = "正在更新…") {
    if (busy) return;
    working(msg);
    try {
      const result = await fn();
      await reload();
      if (result) say(result);
    } catch (e) {
      say(e.message);
    } finally {
      working("");
    }
  }
  useEffect(() => {
    reload().catch((e) => say(e.message));
    const a = api.thumbs(merge),
      b = api.progress(working);
    return () => {
      a();
      b();
    };
  }, []);
  const { files, roots } = data;
  const stats = useMemo(() => {
    const count = { all: files.length, heart: 0, empty: 0, offline: 0 },
      tags = new Map(),
      albums = new Map(),
      sources = new Map();
    const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    for (const f of files) {
      count.heart += f.favorite;
      count.empty += !f.tags.length;
      count.offline += f.missing;
      for (const v of f.tags) inc(tags, v);
      for (const v of f.albums) inc(albums, v);
      inc(sources, f.root);
    }
    return { count, tags, albums, sources };
  }, [files]);
  const [key, title, val, folder] = scope;
  const lastClick = useRef(null);
  function repeatClick(e) {
    const last = lastClick.current;
    lastClick.current = null;
    if (
      !last ||
      !e.isTrusted ||
      performance.now() - last.time > 430 ||
      Math.hypot(e.clientX - last.x, e.clientY - last.y) > 5 ||
      e.ctrlKey ||
      e.shiftKey
    )
      return;
    if (results.some((a) => a.id === last.id)) {
      e.stopPropagation();
      preview(last.id);
    }
  }
  const tree = useMemo(() => {
    const tree = new Map();
    if (key === "root")
      for (const f of files) {
        if (f.root !== val) continue;
        let parent = tree,
          prefix = "";
        for (const name of f.rel.split(/[\\/]/).slice(0, -1)) {
          prefix += name + "/";
          if (!parent.has(name))
            parent.set(name, { children: new Map(), n: 0, path: prefix });
          const node = parent.get(name);
          node.n++;
          parent = node.children;
        }
      }
    return tree;
  }, [files, key, val]);
  const results = useMemo(() => {
    const parts = query.trim().toLowerCase().split(/\s+/);
    const matched = files.filter((f) => {
      if (
        (key === "heart" && !f.favorite) ||
        (key === "empty" && f.tags.length) ||
        (key === "offline" && !f.missing) ||
        (key === "root" &&
          (f.root !== val ||
            (folder && !f.rel.replaceAll("\\", "/").startsWith(folder)))) ||
        (key === "tags" && !f.tags.includes(val)) ||
        (key === "albums" && !f.albums.includes(val))
      )
        return false;
      if (
        (kind !== "all" && kind !== f.type) ||
        min > f.rating ||
        (ext && ext !== f.ext)
      )
        return false;
      if (
        orient &&
        (!f.w ||
          (orient === "landscape"
            ? f.w <= f.h
            : orient === "portrait"
              ? f.w >= f.h
              : f.w !== f.h))
      )
        return false;
      if (color && !f.colors.some((c) => near(hue(c), hue(color))))
        return false;
      if (!query) return true;
      const text = [f.rel, f.note, ...f.tags, ...f.albums]
        .join(" ")
        .toLowerCase();
      return parts.every((p) => text.includes(p));
    });
    if (sort !== "added")
      matched.sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name, "zh", { numeric: true })
          : b[sort] - a[sort],
      );
    return matched;
  }, [files, scope, query, kind, sort, min, color, ext, orient]);
  const selectedIds = useMemo(() => new Set(picked), [picked]);
  const selected = useMemo(() => {
    return results.filter((x) => selectedIds.has(x.id));
  }, [results, selectedIds]);
  const index =
    viewer === null ? -1 : results.findIndex((x) => x.id === viewer);
  function choose(scope) {
    select(scope);
    clear();
    multi(false);
  }
  function reset() {
    rate(0);
    format("");
    shape("");
    tint("");
  }
  function clear() {
    search("");
    type("all");
    reset();
    pick([]);
  }
  function edit(patch, ids = selected.map((f) => f.id)) {
    api.edit(ids, patch).then(merge, (e) => say(e.message));
  }
  function copy(t) {
    api.copy(t).then(() => say("已复制"));
  }
  function activate(e, f, i) {
    if (!batch && !e.shiftKey && !e.ctrlKey)
      lastClick.current = {
        time: performance.now(),
        x: e.clientX,
        y: e.clientY,
        id: f.id,
      };
    if (e.shiftKey && anchor.current != null) {
      const j = results.findIndex((x) => x.id === anchor.current);
      if (j >= 0) {
        pick(
          results.slice(Math.min(j, i), Math.max(j, i) + 1).map((x) => x.id),
        );
        return;
      }
    }
    anchor.current = f.id;
    const list = selected.map((x) => x.id);
    pick(
      e.ctrlKey || batch
        ? list.includes(f.id)
          ? list.filter((id) => id !== f.id)
          : [...list, f.id]
        : [f.id],
    );
  }
  useEffect(() => {
    area.current?.scrollTo(0, 0);
    more(80);
    anchor.current = null;
  }, [scope, kind, query, color, ext, min, sort, orient]);
  useEffect(() => {
    if (!sentinel.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) more((n) => n + 80);
      },
      { root: area.current, rootMargin: "400px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [limit, results.length, mode]);
  useEffect(() => {
    const keydown = (e) => {
      if (index !== -1 || e.isComposing) return;
      if (e.key === "Escape") {
        if (confirm) ask(null);
        else if (settings) manage(false);
        else if (picked.length) {
          pick([]);
          multi(false);
        } else clear();
        return;
      }
      if (settings) return;
      if (e.ctrlKey && ["f", "k"].includes(e.key)) {
        e.preventDefault();
        input.current?.select();
        return;
      }
      if (e.target.matches("input,textarea,select,[contenteditable]")) return;
      if (e.ctrlKey && e.key === "a") {
        e.preventDefault();
        pick(results.map((f) => f.id));
        multi(true);
      }
      if (e.code === "Space" && selected.length) {
        e.preventDefault();
        preview(selected[0].id);
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  const total = stats.count;
  const tagRows = [...stats.tags].sort((a, b) => b[1] - a[1]);
  const filterCount = [ext, color, orient, min].filter(Boolean).length;
  function rootName(r) {
    return r.demo ? "示例 · 艺术馆" : r.path.split(/[\\/]/).pop() || r.path;
  }
  const add = () =>
    run(async () => {
      const result = await api.pick();
      if (result && result.startsWith("找到")) {
        choose(["all", "全部资源"]);
        manage(false);
      }
      return result;
    }, "选择目录并扫描…");
  const refresh = () =>
    run(() => api.refresh(key === "root" ? val : null), "正在扫描…");
  return (
    <div
      className="shell"
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes("Files")) drag(true);
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) drag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        drag(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length)
          run(async () => {
            const messages = [];
            for (const f of files) messages.push(await api.drop(f));
            return messages.join(" · ");
          });
      }}
    >
      <header className="top">
        <div className="brand">
          <img src={logo} />
          栖集<small>Q I J I</small>
        </div>
        <label className="search">
          <Search />
          <input
            ref={input}
            placeholder="搜索文件名、标签、合集或备注"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query ? (
            <Btn title="清空" icon={X} onClick={() => search("")} />
          ) : (
            <kbd>Ctrl K</kbd>
          )}
        </label>
        <div className="fill" />
        <Btn
          title="重新扫描目录"
          icon={RefreshCw}
          onClick={refresh}
          disabled={!!busy}
        />
        <button className="primary" onClick={add} disabled={!!busy}>
          <FolderPlus />
          添加目录
        </button>
      </header>
      <div className="body" onClickCapture={repeatClick}>
        <aside className="sidebar">
          <div className="navscroll">
            {[
              [LibraryBig, "全部资源", "all"],
              [Heart, "我的收藏", "heart"],
              [Tags, "未标注", "empty"],
              ...(total.offline ? [[CloudOff, "离线文件", "offline"]] : []),
            ].map(([Icon, name, id]) => (
              <Nav
                key={id}
                text={name}
                icon={Icon}
                count={total[id]}
                active={id === key}
                onClick={() => choose([id, name])}
              />
            ))}
            <h4>
              本地目录
              <Btn title="添加目录" icon={Plus} onClick={add} />
            </h4>
            {roots.map((r) => (
              <React.Fragment key={r.id}>
                <Nav
                  text={rootName(r)}
                  count={stats.sources.get(r.id) || 0}
                  icon={r.demo ? BookImage : r.online ? Folder : CloudOff}
                  active={key === "root" && val === r.id && !folder}
                  onClick={() => choose(["root", rootName(r), r.id])}
                />
                {key === "root" && val === r.id && tree.size > 0 && (
                  <Branch
                    nodes={tree}
                    scope={scope}
                    id={r.id}
                    choose={choose}
                  />
                )}
              </React.Fragment>
            ))}
            {!roots.length && (
              <button className="hint" onClick={add}>
                挂载本地文件夹
              </button>
            )}
            <h4>
              我的合集
              <Btn
                title="将所选加入新合集"
                icon={Plus}
                onClick={() => {
                  if (selected.length)
                    document.querySelector("input[list=albums]")?.focus();
                  else {
                    multi(true);
                    say("选择资源后，在右侧输入合集名称");
                  }
                }}
              />
            </h4>
            {[...stats.albums].map(([a, n]) => (
              <Nav
                key={a}
                text={a}
                count={n}
                active={key === "albums" && val === a}
                onClick={() => choose(["albums", a, a])}
                icon={Layers3}
              />
            ))}
            <h4>
              常用标签
              <Tag />
            </h4>
            {tagRows.slice(0, expanded ? undefined : 7).map(([t, n], i) => (
              <Nav
                key={t}
                text={t}
                count={n}
                active={key === "tags" && val === t}
                onClick={() => choose(["tags", t, t])}
                color={
                  [
                    "#52aa8c",
                    "#778fc4",
                    "#c48b59",
                    "#ca8098",
                    "#9382b2",
                    "#c3a042",
                  ][i % 6]
                }
              />
            ))}
            {tagRows.length > 7 && (
              <button className="hint" onClick={() => expand(!expanded)}>
                {expanded ? "收起" : "查看全部 " + tagRows.length + " 个标签"}
                <ChevronDown />
              </button>
            )}
          </div>
          <div className="bottom">
            <Btn
              title="资源库管理"
              icon={Settings2}
              onClick={() => manage(true)}
            >
              资源库管理
            </Btn>
            <small>v1.0</small>
          </div>
        </aside>
        <main>
          <div className="title">
            <h1>{title}</h1>
            <span>{results.length} 项</span>
            <div className="fill" />
            <Btn
              title="多选"
              icon={CheckSquare}
              active={batch}
              onClick={() => {
                multi(!batch);
                pick([]);
              }}
            />
            <label className="sort">
              <ArrowDownWideNarrow />
              <select
                title="排序"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {Object.entries({
                  added: "添加时间",
                  mtime: "修改时间",
                  name: "名称",
                  bytes: "大小",
                  rating: "评分",
                }).map(([v, s]) => (
                  <option key={v} value={v}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <div className="switch">
              {[
                [LayoutGrid, "grid", "网格"],
                [Columns3, "masonry", "瀑布流"],
                [List, "list", "列表"],
              ].map(([Icon, id, name]) => (
                <Btn
                  key={id}
                  title={name}
                  icon={Icon}
                  active={mode === id}
                  onClick={() => {
                    layout(id);
                    localStorage.mode = id;
                  }}
                />
              ))}
            </div>
            <Btn
              title="资源详情"
              icon={PanelRight}
              active={selected.length > 0}
              onClick={() =>
                pick(selected.length || !results.length ? [] : [results[0].id])
              }
            />
          </div>
          <div className="tabs">
            {Object.entries(kinds).map(([v, s]) => (
              <button
                key={v}
                className={kind === v ? "on" : ""}
                onClick={() => {
                  type(v);
                  pick([]);
                }}
              >
                {s}
              </button>
            ))}
            <div className="fill" />
            <Btn
              title="筛选"
              icon={SlidersHorizontal}
              active={filters || filterCount > 0}
              onClick={() => filter(!filters)}
            >
              筛选{filterCount || ""}
            </Btn>
          </div>
          {filters && (
            <div className="filters">
              {colors.map((c) => (
                <button
                  key={c}
                  onClick={() => tint(c === color ? "" : c)}
                  style={{ background: c }}
                  title={c}
                  className={c === color ? "chosen" : ""}
                />
              ))}
              <select value={ext} onChange={(e) => format(e.target.value)}>
                <option value="">全部格式</option>
                {each(files.map((x) => x.ext)).map((x) => (
                  <option key={x} value={x}>
                    {x.toUpperCase()}
                  </option>
                ))}
              </select>
              <select value={orient} onChange={(e) => shape(e.target.value)}>
                <option value="">全部构图</option>
                <option value="landscape">横向</option>
                <option value="portrait">纵向</option>
                <option value="square">方形</option>
              </select>
              <select value={min} onChange={(e) => rate(+e.target.value)}>
                <option value={0}>全部评分</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} 星及以上
                  </option>
                ))}
              </select>
              <button onClick={reset}>重置</button>
            </div>
          )}
          <div className="scroll" ref={area}>
            {!results.length ? (
              <div className="empty">
                <FolderSearch />
                <h2>
                  {files.length ? "没有匹配的资源" : "添加你的第一个素材目录"}
                </h2>
                <p>
                  {files.length
                    ? "换个关键词或调整筛选条件"
                    : "拖入文件夹或选择本地目录，原文件保留在原位置。"}
                </p>
                <button
                  className="primary"
                  onClick={
                    files.length ? () => choose(["all", "全部资源"]) : add
                  }
                >
                  {files.length ? "查看全部资源" : "添加目录"}
                </button>
              </div>
            ) : (
              <div className={mode} style={{ "--tile": width + "px" }}>
                {results.slice(0, limit).map((f, i) => {
                  const active = selectedIds.has(f.id);
                  return (
                    <article
                      key={f.id}
                      className={active ? "selected" : ""}
                      draggable={!f.missing}
                      onDragStart={(e) => {
                        e.preventDefault();
                        api.drag(f.id);
                      }}
                      onClick={(e) => activate(e, f, i)}
                      title={f.rel}
                    >
                      <Thumb f={f} />
                      <div className="info">
                        <b>{f.name}</b>
                        <small>
                          {f.ext.toUpperCase()}
                          <em>·</em>
                          {f.w ? f.w + " × " + f.h : sizes(f.bytes)}
                        </small>
                      </div>
                      {mode === "list" && (
                        <>
                          <span>{f.tags.join("  /  ")}</span>
                          <span>{sizes(f.bytes)}</span>
                          <span>{new Date(f.mtime).toLocaleDateString()}</span>
                        </>
                      )}
                      <button
                        className={"heart " + (f.favorite ? "liked" : "")}
                        title="收藏"
                        onDoubleClick={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          edit({ favorite: !f.favorite }, [f.id]);
                        }}
                      >
                        <Heart />
                      </button>
                      {(batch || active) && (
                        <i className="mark">{active && <Check />}</i>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            {results.length > limit && <div ref={sentinel}>正在加载…</div>}
          </div>
          <footer className="bar">
            {busy ? (
              <span>{busy}</span>
            ) : (
              <span>
                {selected.length
                  ? "已选择 " + selected.length + " 项"
                  : "共 " + results.length + " 项"}
                {batch ? " · 多选模式" : ""}
              </span>
            )}
            <div className="fill" />
            <small>双击预览　·　Ctrl 多选　·　空格速览</small>
            <div className="fill" />
            {mode !== "list" && (
              <>
                <LayoutGrid />
                <input
                  title="缩略图尺寸"
                  type="range"
                  min="140"
                  max="390"
                  step="5"
                  value={width}
                  onChange={(e) => {
                    resize(+e.target.value);
                    localStorage.width = e.target.value;
                  }}
                />
              </>
            )}
          </footer>
        </main>
        {selected.length > 0 && (
          <Details
            key={selected.length === 1 ? selected[0].id : "many"}
            items={selected}
            edit={edit}
            roots={roots}
            albums={[...stats.albums.keys()]}
            close={() => {
              pick([]);
              multi(false);
            }}
            view={() => preview(selected[0].id)}
            copy={copy}
          />
        )}
      </div>
      {settings && (
        <div
          className="mask"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              manage(false);
              ask(null);
            }
          }}
        >
          <div className="modal">
            <div className="between">
              <h2>资源库管理</h2>
              <Btn
                title="关闭"
                icon={X}
                onClick={() => {
                  manage(false);
                  ask(null);
                }}
              />
            </div>
            <p>目录只建立索引。移除目录会清除其索引和标注，保留磁盘原文件。</p>
            {roots.map((r) => (
              <div className="source" key={r.id}>
                <HardDrive />
                <div className="fill">
                  <b>
                    {rootName(r)}　{r.online ? "" : "离线"}
                  </b>
                  <p>{r.demo ? "芝加哥艺术博物馆 · 公有领域作品" : r.path}</p>
                </div>
                {!r.demo && (
                  <Btn
                    title="重新扫描"
                    icon={RefreshCw}
                    onClick={() => run(() => api.refresh(r.id))}
                  />
                )}
                {confirm === r.id ? (
                  <>
                    <button
                      className="danger"
                      onClick={() => {
                        run(() => api.remove(r.id));
                        ask(null);
                        choose(["all", "全部资源"]);
                      }}
                    >
                      确认移除
                    </button>
                    <button onClick={() => ask(null)}>取消</button>
                  </>
                ) : (
                  <Btn
                    title="移除目录"
                    icon={Trash2}
                    onClick={() => ask(r.id)}
                  />
                )}
              </div>
            ))}
            <div className="row">
              <button onClick={add}>
                <FolderPlus />
                添加目录
              </button>
              {!roots.some((r) => r.demo) && (
                <button onClick={() => run(api.demo)}>载入示例</button>
              )}
            </div>
            <hr />
            <h3>本地数据</h3>
            <p>{data.dir}</p>
            <p>
              备份含文件路径、缩略图和标注，不包含原文件。请保存在私有位置。
            </p>
            <button
              className="primary"
              onClick={() => run(api.backup, "正在备份…")}
            >
              <DatabaseBackup />
              备份数据库
            </button>
          </div>
        </div>
      )}
      {dragging && <div className="drop">松开以挂载文件夹</div>}
      {toast && <div className="toast">{toast}</div>}
      {index >= 0 && (
        <Preview
          key={viewer}
          file={results[index]}
          position={index + 1 + " / " + results.length}
          close={() => preview(null)}
          step={(d) =>
            preview(results[(index + d + results.length) % results.length].id)
          }
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
