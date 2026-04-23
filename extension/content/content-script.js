const ROOT_ID = 'dns-guard-root'

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'dns-guard:state-updated') {
    renderState(message.state)
  }

  if (message?.type === 'dns-guard:hide-overlay') {
    hideOverlay()
  }
})

function renderState(state) {
  if (!state?.isSupported) {
    hideOverlay()
    return
  }

  if (state.risk.shouldBlock) {
    renderBlockingOverlay(state)
    return
  }

  if (state.risk.level !== 'review') {
    hideOverlay()
    return
  }

  renderBanner(state)
}

function getRoot() {
  let root = document.getElementById(ROOT_ID)

  if (!root) {
    root = document.createElement('div')
    root.id = ROOT_ID
    root.attachShadow({ mode: 'open' })
    document.documentElement.appendChild(root)
  }

  return root
}

function renderBanner(state) {
  const root = getRoot()

  root.shadowRoot.innerHTML = `
    <style>${getStyles()}</style>
    <div class="banner ${state.risk.level}">
      <div class="eyebrow">DNS Guard</div>
      <div class="content">
        <strong>${escapeHtml(state.domain)}</strong>
        <span>${escapeHtml(state.risk.summary)}</span>
      </div>
      <button id="dismiss">Dismiss</button>
    </div>
  `

  root.shadowRoot.getElementById('dismiss')?.addEventListener('click', () => hideOverlay())
}

function renderBlockingOverlay(state) {
  const root = getRoot()

  root.shadowRoot.innerHTML = `
    <style>${getStyles()}</style>
    <div class="shell">
      <div class="overlay">
        <div class="eyebrow">DNS Guard Hard Stop</div>
        <h1>This site changed since the version you trusted.</h1>
        <p>${escapeHtml(state.risk.summary)}</p>
        <div class="facts">
          <div><span>Domain</span><strong>${escapeHtml(state.domain)}</strong></div>
          <div><span>Status</span><strong>${escapeHtml(getRiskLabel(state.risk.level))}</strong></div>
          <div><span>Signals</span><strong>${escapeHtml(formatReasons(state.risk.reasons) || 'No details')}</strong></div>
        </div>
        ${renderDiffSection(state.snapshotDiff)}
        <div class="actions">
          <button id="leave">Leave site</button>
          <button id="trust" class="secondary">Update Trusted Version</button>
        </div>
      </div>
    </div>
  `

  root.shadowRoot.getElementById('leave')?.addEventListener('click', () => {
    window.location.replace('about:blank')
  })

  root.shadowRoot.getElementById('trust')?.addEventListener('click', async () => {
    const trustButton = root.shadowRoot.getElementById('trust')
    trustButton.disabled = true

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'dns-guard:trust-domain',
        domain: state.domain
      })

      if (!response?.ok) {
        throw new Error(response?.error ?? 'Trust action failed.')
      }

      const nextState = await chrome.runtime.sendMessage({
        type: 'dns-guard:get-state',
        url: window.location.href
      })

      if (!nextState?.ok) {
        throw new Error(nextState?.error ?? 'Failed to refresh DNS Guard state.')
      }

      renderState(nextState)
    } catch (error) {
      console.error('[DNS Guard overlay] failed to trust current version', error)
      trustButton.disabled = false
      trustButton.textContent = 'Could not Save'
    }
  })
}

function getRiskLabel(level) {
  switch (level) {
    case 'high':
      return 'Hard Stop'
    case 'review':
      return 'Take A Look'
    case 'low':
    default:
      return 'Looks Okay'
  }
}

function formatReasons(reasons = []) {
  return reasons.map((reason) => {
    switch (reason) {
      case 'IP address changed':
        return 'Server location changed'
      case 'Name server changed':
        return 'DNS provider changed'
      case 'TLS fingerprint changed':
        return 'Site certificate changed'
      case 'Pinned crypto domain':
        return 'High-value crypto site'
      case 'Pinned domain':
        return 'Always-monitored site'
      case 'Crypto-sensitive domain':
        return 'Crypto-sensitive site'
      default:
        return reason
    }
  }).join(' • ')
}

function hideOverlay() {
  document.getElementById(ROOT_ID)?.remove()
}

function getStyles() {
  return `
    :host { all: initial; }
    .shell {
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      display: grid;
      place-items: center;
      background:
        radial-gradient(circle at 20% 10%, rgba(255, 176, 46, 0.18), transparent 28%),
        linear-gradient(180deg, rgba(3, 8, 15, 0.86), rgba(3, 8, 15, 0.94));
      font-family: "Segoe UI", sans-serif;
    }
    .overlay {
      width: min(680px, calc(100vw - 32px));
      border-radius: 28px;
      border: 1px solid rgba(255,255,255,0.08);
      background: rgba(9, 16, 28, 0.96);
      color: #f8fafc;
      padding: 28px;
      box-shadow: 0 30px 100px rgba(0,0,0,0.45);
    }
    .eyebrow {
      color: #f4b740;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.2em;
      text-transform: uppercase;
    }
    h1 {
      margin: 14px 0 12px;
      font-size: 34px;
      line-height: 1.02;
    }
    p {
      margin: 0 0 18px;
      color: #a8b4c5;
      line-height: 1.6;
      font-size: 15px;
    }
    .facts {
      display: grid;
      gap: 10px;
      margin-bottom: 22px;
    }
    .facts div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 0;
      border-top: 1px solid rgba(255,255,255,0.06);
    }
    .facts span {
      color: #8f9db0;
    }
    .facts strong {
      text-align: right;
    }
    .actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .diffs {
      display: grid;
      gap: 12px;
      margin-bottom: 22px;
    }
    .diff-row {
      display: grid;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid rgba(255,255,255,0.06);
    }
    .diff-row:first-child {
      padding-top: 0;
      border-top: 0;
    }
    .diff-row strong {
      font-size: 14px;
    }
    .diff-values {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .diff-value {
      padding: 12px;
      border-radius: 16px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.08);
    }
    .diff-value em {
      display: block;
      margin-bottom: 6px;
      color: #8f9db0;
      font-style: normal;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
    }
    .diff-value span {
      color: #f8fafc;
      font-size: 13px;
      line-height: 1.55;
      word-break: break-word;
    }
    button {
      min-height: 46px;
      border-radius: 999px;
      border: 0;
      padding: 0 18px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
      background: #ff674c;
      color: white;
    }
    button.secondary {
      background: rgba(255,255,255,0.08);
      color: #f8fafc;
      border: 1px solid rgba(255,255,255,0.08);
    }
    .banner {
      position: fixed;
      top: 16px;
      left: 16px;
      right: 16px;
      z-index: 2147483647;
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 14px 18px;
      border-radius: 18px;
      border: 1px solid rgba(255,255,255,0.08);
      background: rgba(9, 16, 28, 0.95);
      color: #f8fafc;
      box-shadow: 0 18px 60px rgba(0,0,0,0.28);
      font-family: "Segoe UI", sans-serif;
    }
    .banner.review { border-color: rgba(255, 176, 46, 0.4); }
    .banner.low { border-color: rgba(95, 208, 165, 0.3); }
    .content {
      display: grid;
      gap: 4px;
      flex: 1;
    }
    .content span {
      color: #a8b4c5;
      font-size: 14px;
    }
    #dismiss {
      background: transparent;
      color: #a8b4c5;
      border: 1px solid rgba(255,255,255,0.1);
    }
    @media (prefers-reduced-motion: reduce) {
      * { transition: none !important; animation: none !important; }
    }
  `
}

function renderDiffSection(rows = []) {
  if (rows.length === 0) {
    return ''
  }

  return `
    <div class="diffs">
      ${rows.map((row) => `
        <div class="diff-row">
          <strong>${escapeHtml(row.label)}</strong>
          <div class="diff-values">
            <div class="diff-value">
              <em>Before</em>
              <span>${escapeHtml(row.before)}</span>
            </div>
            <div class="diff-value">
              <em>Now</em>
              <span>${escapeHtml(row.now)}</span>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
