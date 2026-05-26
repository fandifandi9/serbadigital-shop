from pathlib import Path
import re

path = Path(r"b:/Coding/Serbadigital/src/app/admin/discussions/page.tsx")
text = path.read_text(encoding="utf-8")

input_block = '''                    <div className="flex items-center gap-2">
                      <input
                        value={replyTargetId ? (replyMap[replyTargetId] ?? "") : ""}
                        onChange={(e) =>
                          replyTargetId
                            ? setReplyMap((prev) => ({ ...prev, [replyTargetId]: e.target.value }))
                            : undefined
                        }
                        disabled={!replyTargetId}
                        placeholder="Tulis balasan seperti di aplikasi chatting…"
                        className="min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-100"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            if (replyTargetRow) void saveReply(replyTargetRow)
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowAttachPanel((v) => !v)}
                        disabled={!replyTargetId}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                        title="Lampirkan produk"
                      >
                        <Paperclip className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!replyTargetRow || savingId === replyTargetRow.id}
                        onClick={() => replyTargetRow && void saveReply(replyTargetRow)}
                        className="shrink-0 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {replyTargetRow && savingId === replyTargetRow.id ? "…" : "Kirim"}
                      </button>
                    </div>'''

if text.count(input_block) != 1:
    print('input block count', text.count(input_block))
else:
    text = text.replace(input_block + '\n', '')
    marker = '                    ) : null}\n\n                    {(showAttachPanel'
    replacement = '                    ) : null}\n\n' + input_block + '\n\n                    {(showAttachPanel'
    if marker in text:
        text = text.replace(marker, replacement, 1)
        path.write_text(text, encoding='utf-8')
        print('reordered footer')
    else:
        print('marker not found')
