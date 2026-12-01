// The bot's replies as they'd read on his phone: a plain Telegram-like chat, so each direction is
// judged on its words, not on a themed frame. Telegram renders b, i, u, s, code, pre, blockquote.

import "./thread.css";
import type { Exchange } from "./scene.ts";

export function Thread({ exchanges, title = "Finances" }: { exchanges: Exchange[]; title?: string }) {
  return (
    <div className="tg">
      <div className="tg-head">
        <span className="tg-avatar">F</span>
        <span>
          <b>{title}</b>
          <small>bot</small>
        </span>
      </div>
      <div className="tg-body">
        {exchanges.map((x, i) => (
          <div key={i} className="tg-ex">
            <div className="tg-msg tg-me">{x.me}</div>
            {x.bot.map((b, j) => (
              <div key={j} className="tg-bot">
                <div className="tg-msg" dangerouslySetInnerHTML={{ __html: b.html.replace(/\n/g, "<br>") }} />
                {b.buttons && (
                  <div className="tg-keys">
                    {b.buttons.map((row, r) => (
                      <div key={r} className="tg-row">
                        {row.map((k) => (
                          <span key={k} className="tg-key">
                            {k}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
