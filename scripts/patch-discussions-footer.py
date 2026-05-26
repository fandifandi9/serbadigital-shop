from pathlib import Path

path = Path(r"b:/Coding/Serbadigital/src/app/admin/discussions/page.tsx")
text = path.read_text(encoding="utf-8")
start = text.find('                    <motion.div className="rounded-lg bg-slate-50')
if start == -1:
    start = text.find('                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 ring-1 ring-slate-100">')
end = text.find('                    {replyQuote ? (', start)
if start != -1 and end != -1:
    text = text[:start] + text[end:]
    path.write_text(text, encoding='utf-8')
    print('removed footer hints')
else:
    print('not found', start, end)
