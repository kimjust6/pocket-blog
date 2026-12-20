import { h, render } from 'vue';
import AppIcon from '../components/layout/AppIcon.vue';

let prismLoadPromise = null;

function loadScript(src, integrity) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.integrity = integrity;
        s.crossOrigin = 'anonymous';
        s.referrerPolicy = 'no-referrer';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

export function ensurePrismLoaded() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve();
    if (window.Prism && typeof window.Prism.highlightAllUnder === 'function') return Promise.resolve();
    if (prismLoadPromise) return prismLoadPromise;

    if (!document.querySelector('link[data-prism-theme]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-tomorrow.min.css';
        link.integrity =
            'sha512-vswe+cgvic/XBoF1OcM/TeJ2FW0OofqAVdCZiEYkd6dwGXthvkSFWOoGGJgS2CW70VK5dQM5Oh+7ne47s74VTg==';
        link.crossOrigin = 'anonymous';
        link.referrerPolicy = 'no-referrer';
        link.setAttribute('data-prism-theme', 'true');
        document.head.appendChild(link);
    }

    prismLoadPromise = loadScript(
        'https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/prism.min.js',
        'sha512-7Z9J3l1+EYfeaPKcGXu3MS/7T+w19WtKQY/n+xzmw4hZhJ9tyYmcUS+4QqAlzhicE5LAfMQSF3iFTK9bQdTxXg=='
    )
        .then(() =>
            loadScript(
                'https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/plugins/autoloader/prism-autoloader.min.js',
                'sha512-SkmBfuA2hqjzEVpmnMt/LINrjop3GKWqsuLSSB3e7iBmYK7JuWw4ldmmxwD9mdm2IRTTi0OxSAfEGvgEi0i2Kw=='
            )
        )
        .catch((err) => {
            prismLoadPromise = null;
            console.debug('PrismJS lazy load skipped:', err);
        });

    return prismLoadPromise;
}

export function enhanceCodeBlocks(container) {
    const root = container || (typeof document !== 'undefined' ? document.querySelector('main .prose, main.prose') : null);
    if (!root) return;
    const pres = root.querySelectorAll('pre');
    if (pres.length === 0) return;

    const setCopyIcon = (btn, iconName, extraClass) => {
        render(h(AppIcon, { name: iconName, iconClass: extraClass || 'h-3.5 w-3.5' }), btn);
    };

    pres.forEach((pre) => {
        if (pre.dataset.copyEnhanced) return;
        pre.dataset.copyEnhanced = 'true';
        pre.style.position = 'relative';

        const codeEl = pre.querySelector('code');
        const langClass = codeEl ? Array.from(codeEl.classList).find((c) => c.startsWith('language-')) : null;
        const lang = langClass ? langClass.replace(/^language-/, '').trim() : '';
        if (lang && lang !== 'none' && lang !== 'plaintext') {
            const langLabel = document.createElement('span');
            langLabel.className =
                'absolute top-2.5 left-3.5 text-[11px] font-mono uppercase tracking-wider text-base-content/50 select-none pointer-events-none';
            langLabel.textContent = lang;
            pre.appendChild(langLabel);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className =
            'btn btn-ghost btn-xs btn-circle absolute top-2 right-2 text-base-content/70 hover:text-base-content bg-base-200/80 hover:bg-base-200 transition-all';
        copyBtn.setAttribute('aria-label', 'Copy code to clipboard');
        setCopyIcon(copyBtn, 'copy');

        copyBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const codeEl = pre.querySelector('code');
            const text = codeEl ? codeEl.innerText : pre.innerText;
            if (navigator.clipboard) {
                navigator.clipboard.writeText(text).then(() => {
                    setCopyIcon(copyBtn, 'check', 'h-3.5 w-3.5 text-success');
                    setTimeout(() => {
                        setCopyIcon(copyBtn, 'copy');
                    }, 2000);
                }).catch(() => {});
            }
        });

        pre.appendChild(copyBtn);
    });

    if (root.querySelector('pre code')) {
        ensurePrismLoaded().then(() => {
            if (window.Prism && typeof window.Prism.highlightAllUnder === 'function') {
                window.Prism.highlightAllUnder(root);
            }
        });
    }
}
