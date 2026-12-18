# The Python half of the code runner. Loaded once by worker.js.
import sys, io, re, ast, base64, builtins, traceback, types, os, glob, linecache
import _ccs
from pyodide.code import eval_code_async
from pyodide.ffi import run_sync, can_run_sync, to_js

import warnings
warnings.filterwarnings("ignore", message="The [xy] parameter as float")
warnings.filterwarnings("ignore", message="JsProxy.as_object_map")

_scopes, _dbs, _user_files, _state = {}, {}, set(), {"figs": [], "out": []}

HELP = {
 "NameError": "Python doesn't know that name. Check the spelling and capital letters, or make sure the line that creates it has run.",
 "SyntaxError": "Python can't read this line. Look for a missing colon, bracket or quotation mark, here or on the line above.",
 "IndentationError": "Check the spaces at the start of the line. Lines that belong together must line up.",
 "TypeError": "You may be mixing types, such as adding text to a number, or giving a function the wrong inputs.",
 "ValueError": "The type is right, but the value isn't something this function can use.",
 "KeyError": "There's no column or key with that exact name. Check spelling, capitals and spaces.",
 "IndexError": "That position doesn't exist. Remember that counting starts at 0.",
 "AttributeError": "That tool doesn't belong to this kind of value. Check the spelling after the dot.",
 "ZeroDivisionError": "You divided by zero. Check the number under the division sign.",
 "FileNotFoundError": "No file has that exact name here. Check the spelling, or upload the file first.",
 "ModuleNotFoundError": "That library isn't available on this site. You can open the notebook in Colab instead.",
}

def note_file(name):
    _user_files.add(name)
    for c in _dbs.values(): c.close()
    _dbs.clear()

def reset_scope(name):
    _scopes.pop(name, None)
    c = _dbs.pop(name, None)
    if c: c.close()

def _input(prompt=""):
    if not can_run_sync():
        raise RuntimeError("This browser can't pause for typed answers. Use Chrome or Edge, or store the value in a variable instead, like name = \"Sam\".")
    answer = run_sync(_ccs.ask(str(prompt)))
    print(f"{prompt}{answer}")
    return answer
builtins.input = _input

def _emit_fig(fig):
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=110, bbox_inches="tight")
    titles = [t for t in [(fig._suptitle.get_text() if fig._suptitle else "")] + [a.get_title(loc=l) for a in fig.axes for l in ("left","center")] if t]
    _ccs.emit("image", to_js({"src": base64.b64encode(buf.getvalue()).decode(), "alt": "Chart: " + "; ".join(titles) if titles else "Chart with no title"}, dict_converter=__import__("js").Object.fromEntries))

def _flush(*a, **k):
    import matplotlib.pyplot as plt
    for n in plt.get_fignums():
        f = plt.figure(n)
        if f.axes:
            _emit_fig(f); _state["figs"].append(f)
        plt.close(f)

def _hook():
    plt = sys.modules.get("matplotlib.pyplot")
    if plt is None:
        try: import matplotlib.pyplot as plt
        except ImportError: return
    plt.show = _flush

def display(*values, **kw):
    for v in values:
        if v is None: continue
        if type(v).__module__.startswith("matplotlib") and type(v).__name__ == "Figure":
            _flush(); continue
        h = getattr(v, "_repr_html_", None)
        html = None
        if h and not isinstance(v, type):
            try: html = h()
            except Exception: html = None
        if html: _ccs.emit("html", html)
        else: _ccs.emit("text", repr(v) + "\n")
builtins.display = display

# Small stand-ins for the parts of Colab that only exist on Google's computers.
def _colab():
    g = sys.modules.get("google") or types.ModuleType("google")
    g.__path__ = getattr(g, "__path__", [])
    colab = types.ModuleType("google.colab"); colab.__path__ = []
    files = types.ModuleType("google.colab.files"); drive = types.ModuleType("google.colab.drive")
    def upload():
        if _user_files: print("Using the files you added here:", ", ".join(sorted(_user_files)))
        else: print("Press the Add data file button at the top of the Notebook Lab, then run this cell again.")
        return {n: open(n, "rb").read() for n in _user_files if os.path.exists(n)}
    def download(path): _ccs.save(os.path.basename(path), to_js(open(path, "rb").read()))
    def mount(*a, **k): print("Google Drive can't connect here. Download your file from Drive, then add it with the Add data file button.")
    files.upload, files.download, drive.mount = upload, download, mount
    colab.files, colab.drive, g.colab = files, drive, colab
    sys.modules.update({"google": g, "google.colab": colab, "google.colab.files": files, "google.colab.drive": drive})
_colab()

def _db(scope):
    import sqlite3, pandas as pd
    if scope and scope in _dbs: return _dbs[scope]
    con = sqlite3.connect(":memory:")
    for f in sorted(glob.glob("*.csv")):
        try: pd.read_csv(f).to_sql(re.sub(r"\W+", "_", f[:-4]), con, index=False, if_exists="replace")
        except Exception: pass
    if scope: _dbs[scope] = con
    return con

def _sql(code, scope, ns):
    import sqlite3, pandas as pd
    con = _db(scope); frame = None; stmt = ""
    for v, t in list(ns.items()):
        if isinstance(t, pd.DataFrame) and not v.startswith("_") and v.isidentifier() and re.search(rf"\b{v}\b", code):
            try: t.to_sql(v, con, index=False, if_exists="replace")
            except Exception: pass
    def go(s):
        nonlocal frame
        if not re.sub(r"--[^\n]*|/\*.*?\*/", "", s, flags=re.S).strip(" \n;\t"): return
        cur = con.execute(s)
        if cur.description:
            frame = pd.DataFrame(cur.fetchall(), columns=[d[0] for d in cur.description])
            _ccs.emit("html", frame.to_html(index=False, max_rows=60)); _ccs.emit("note", f"{len(frame)} row" + ("" if len(frame) == 1 else "s"))
        else: con.commit(); _ccs.emit("note", "Done.")
    for ch in code:
        stmt += ch
        if ch == ";" and sqlite3.complete_statement(stmt): go(stmt); stmt = ""
    go(stmt)
    return frame

async def _magics(code):
    lines = code.split("\n")
    for i, l in enumerate(lines):
        s = l.strip()
        if not re.match(r"[!%]", s): continue
        m = re.match(r"[!%]pip\s+install\s+(.*)", s)
        if m:
            import micropip
            for p in [x for x in m.group(1).split() if not x.startswith("-")]:
                try: await micropip.install(p); print("Installed", p)
                except Exception: print(f"Couldn't install {p} here. Libraries with special compiled parts need Colab.")
        elif s.startswith("!"): print(f"Skipped '{s}'. Shell commands only work in Colab.")
        lines[i] = re.match(r"\s*", l).group(0) + "pass"
    return "\n".join(lines)

def _explain(e, code, sql):
    if sql: return f"SQL error: {e}", "Check the spelling of table and column names, put text in single quotes, and put commas between columns."
    name = type(e).__name__; line = None
    if isinstance(e, SyntaxError): line = e.lineno; msg = f"{name}: {e.msg}"
    else:
        for fr in traceback.extract_tb(e.__traceback__):
            if fr.filename == "<cell>": line = fr.lineno
        tail = [x for x in traceback.TracebackException.from_exception(e).format_exception_only()]
        msg = "".join(tail).strip()
        if len(msg) > 900: msg = msg[:900] + "..."
    src = code.split("\n")
    where = f"Line {line}:  {src[line-1].strip()}\n" if line and 0 < line <= len(src) else ""
    tip = next((HELP[c.__name__] for c in type(e).__mro__ if c.__name__ in HELP), "")
    if isinstance(e, RecursionError): tip = "The function keeps calling itself without stopping."
    return where + msg, tip

class _Tee:
    def __init__(self, real): self.real, self.buf = real, []
    def write(self, s): self.buf.append(s); return self.real.write(s)
    def flush(self): self.real.flush()
    def __getattr__(self, k): return getattr(self.real, k)

async def run_cell(code, lang, scope, check):
    ns = _scopes.setdefault(scope, {"__name__": "__main__"}) if scope else {"__name__": "__main__"}
    _state["figs"] = []
    if "matplotlib" in sys.modules or re.search(r"matplotlib|\.plot\b|\.hist\(|\.boxplot\(", code): _hook()
    if "pyodide_http" not in sys.modules and "://" in code:
        try: import pyodide_http; pyodide_http.patch_all()
        except ImportError: pass
    tee = _Tee(sys.stdout); old = sys.stdout; sys.stdout = tee
    sql = lang == "sql"; result = None; body = code
    m = re.match(r"\s*%%sql[^\n]*\n", code)
    if m: sql = True; body = code[m.end():]
    try:
        if sql: result = _sql(body, scope, ns)
        else:
            body = re.sub(r"^(\s*)%%\w+[^\n]*", r"\1pass", body) if re.match(r"\s*%%", body) else body
            if re.search(r"^\s*[!%]", body, re.M): body = await _magics(body)
            result = await eval_code_async(body, globals=ns, filename="<cell>")
            if result is not None: ns["_"] = result; display(result)
        if "matplotlib.pyplot" in sys.modules: _flush()
        sys.stdout.flush()
    except BaseException as e:
        sys.stdout.flush()
        if "matplotlib.pyplot" in sys.modules:
            try: _flush()
            except Exception: pass
        msg, tip = _explain(e, body, sql)
        return to_js({"ok": False, "error": msg, "tip": tip}, dict_converter=__import__("js").Object.fromEntries)
    finally:
        sys.stdout = old
    out = {"ok": True}
    if check:
        g = dict(ns); g.update(code=code, out="".join(tee.buf), result=result)
        try:
            import pandas as pd; g.setdefault("pd", pd)
            if sql and result is None: raise AssertionError("Your query needs to show a table. Start it with SELECT.")
        except ImportError: pass
        except AssertionError as e:
            return to_js({"ok": True, "passed": False, "feedback": str(e)}, dict_converter=__import__("js").Object.fromEntries)
        last = _state["figs"][-1] if _state["figs"] else types.SimpleNamespace(axes=[])
        if "plt." in check: g["plt"] = types.SimpleNamespace(gcf=lambda: last)
        keep = sys.stdout; sys.stdout = io.StringIO()
        try: exec(compile(check, "<check>", "exec"), g); out["passed"] = True
        except AssertionError as e: out.update(passed=False, feedback=str(e) or "Not quite yet.")
        except NameError as e:
            n = getattr(e, "name", None) or "that name"
            out.update(passed=False, feedback=f"I couldn't find {n}. Create it with exactly that name.")
        except Exception as e: out.update(passed=False, feedback=f"Your code ran, but the check couldn't use your answer ({type(e).__name__}: {e}).")
        finally: sys.stdout = keep
    return to_js(out, dict_converter=__import__("js").Object.fromEntries)
