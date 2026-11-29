"""サムネイル作成ツール。サーバは不要。引数なしでウィンドウを開く。"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import tkinter as tk
from tkinter import filedialog, messagebox, ttk

from PIL import Image, ImageTk

from render import CANVAS_SIZE, render_thumbnail, save_thumbnail

PREVIEW_WIDTH = 780


def default_save_dir() -> Path:
    repo_og = Path(__file__).resolve().parents[2] / "keiba-blog" / "public" / "images" / "og"
    if repo_og.is_dir():
        return repo_og
    pictures = Path.home() / "Pictures"
    return pictures if pictures.is_dir() else Path.home()


def safe_filename(title: str) -> str:
    name = " ".join(title.split())
    name = re.sub(r'[<>:"/\\|?*]', "", name).strip(" .")
    if not name:
        name = "thumbnail"
    return name[:40] + ".png"


class App(tk.Tk):
    def __init__(self, initial_title: str = "") -> None:
        super().__init__()
        self.title("サムネイル作成")
        self.minsize(860, 680)
        self.configure(background="#f3f3f3")
        self._photo: ImageTk.PhotoImage | None = None
        self._preview_job: str | None = None
        self._save_dir = default_save_dir()

        style = ttk.Style(self)
        if "vista" in style.theme_names():
            style.theme_use("vista")

        outer = ttk.Frame(self, padding=16)
        outer.pack(fill="both", expand=True)

        ttk.Label(outer, text="ブログタイトル").pack(anchor="w")
        self.text = tk.Text(
            outer,
            height=4,
            wrap="char",
            font=("Yu Gothic UI", 14),
            undo=True,
            padx=8,
            pady=6,
        )
        self.text.pack(fill="x", pady=(4, 0))
        if initial_title:
            self.text.insert("1.0", initial_title)
        self.text.focus_set()
        self.text.bind("<KeyRelease>", self._schedule_preview)
        self.text.bind("<<Paste>>", self._schedule_preview)

        hint = ttk.Label(
            outer,
            text="改行で行を分けられます。長いタイトルは枠に収まるよう自動で縮小します。出力は 1200×630 の PNG です。",
        )
        hint.pack(anchor="w", pady=(6, 10))

        self.preview = ttk.Label(outer, anchor="center")
        self.preview.pack(fill="both", expand=True)

        bar = ttk.Frame(outer)
        bar.pack(fill="x", pady=(12, 0))
        self.save_button = ttk.Button(bar, text="PNGを保存", command=self.save)
        self.save_button.pack(side="left")
        self.status = ttk.Label(bar, text="")
        self.status.pack(side="left", padx=(12, 0))

        self.bind("<Control-s>", self._save_event)
        self.bind("<Control-S>", self._save_event)
        self.refresh_preview()

    def current_title(self) -> str:
        return self.text.get("1.0", "end-1c")

    def _schedule_preview(self, _event: object = None) -> None:
        if self._preview_job is not None:
            self.after_cancel(self._preview_job)
        self._preview_job = self.after(60, self.refresh_preview)

    def _save_event(self, _event: object = None) -> str:
        self.save()
        return "break"

    def refresh_preview(self) -> None:
        self._preview_job = None
        title = self.current_title()
        try:
            result = render_thumbnail(title)
        except FileNotFoundError as exc:
            self.status.configure(text=str(exc))
            self.save_button.state(["disabled"])
            return

        width = PREVIEW_WIDTH
        height = round(CANVAS_SIZE[1] * width / CANVAS_SIZE[0])
        preview = result.image.resize((width, height), Image.Resampling.LANCZOS)
        self._photo = ImageTk.PhotoImage(preview)
        self.preview.configure(image=self._photo)

        stripped = title.strip()
        if not stripped:
            self.status.configure(text="タイトルを入力してください")
            self.save_button.state(["disabled"])
            return

        shown = " / ".join(line for line in result.lines if line)
        self.status.configure(text=f"{result.font_size}px・{len(result.lines)}行　{shown}")
        self.save_button.state(["!disabled"])

    def save(self) -> None:
        title = self.current_title()
        if not title.strip():
            messagebox.showinfo("サムネイル作成", "タイトルを入力してください。", parent=self)
            return
        path = filedialog.asksaveasfilename(
            parent=self,
            title="サムネイルを保存",
            defaultextension=".png",
            filetypes=[("PNG", "*.png")],
            initialdir=str(self._save_dir),
            initialfile=safe_filename(title),
        )
        if not path:
            return
        output = Path(path)
        try:
            save_thumbnail(title, output)
        except OSError as exc:
            messagebox.showerror("保存できませんでした", str(exc), parent=self)
            return
        self._save_dir = output.parent
        self.status.configure(text=f"保存しました: {output}")


def _enable_dpi() -> None:
    if sys.platform != "win32":
        return
    try:
        import ctypes

        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except (AttributeError, OSError):
        return


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="ブログタイトルをサムネイル画像に描く")
    parser.add_argument("--title", "-t", help="描くタイトル。改行は \\n")
    parser.add_argument("--output", "-o", type=Path, help="保存先 PNG。指定するとウィンドウを開かない")
    args = parser.parse_args(argv)

    if args.output is not None:
        title = (args.title or "").replace("\\n", "\n")
        if not title.strip():
            print("タイトルを --title で指定してください。", file=sys.stderr)
            return 2
        result = save_thumbnail(title, args.output)
        print(f"{args.output} ({result.font_size}px, {len(result.lines)}行)")
        return 0

    _enable_dpi()
    initial = (args.title or "").replace("\\n", "\n")
    app = App(initial_title=initial)
    app.mainloop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
