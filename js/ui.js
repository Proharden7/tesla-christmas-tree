/**
 * UI 控制层：主题切换、倒计时、祝福语编辑、音乐开关、摄像头引导、照片上传、礼盒弹窗与定制。
 */
import { STATE, THEMES } from './config.js';
import { handleImageUpload, clearAllPhotos, photoCount, getPhotoParticleByIndex, hasCustomPhotos, loadShijiuGallery } from './photos.js';
import { toggleMusic, isMusicPlaying } from './music.js';
import { startGestures, stopGestures } from './gestures.js';
import { saveGifts, resetGifts } from './gifts.js';

let giftsData = [];
let currentGiftIdx = 0;
let toastTimer = null;

const WISH_STORAGE_KEY = 'tesla-xmas-wish-v1';

export function initUI(initialGifts) {
    giftsData = initialGifts;

    applySavedWish();
    startCountdown();
    bindBottomDock();
    bindTopBar();
    bindModals();
    window.addEventListener('keydown', onKeyDown);
    syncThemeUI(STATE.theme);
    syncModeButtons();
}

/* ---------- 顶部标题与圣诞倒计时 ---------- */

function applySavedWish() {
    const titleEl = document.getElementById('tree-title');
    const wishInput = document.getElementById('wish-input');
    const wishModalInput = document.getElementById('wish-modal-input');
    let saved = 'Merry Christmas';
    try {
        saved = localStorage.getItem(WISH_STORAGE_KEY) || 'Merry Christmas';
    } catch {
        // ignore
    }

    const commitWish = (raw) => {
        const text = String(raw || '').trim() || 'Merry Christmas';
        if (titleEl) titleEl.textContent = text;
        if (wishInput && wishInput.value !== text) wishInput.value = text;
        if (wishModalInput && wishModalInput.value !== text) wishModalInput.value = text;
        try {
            localStorage.setItem(WISH_STORAGE_KEY, text);
        } catch {
            // ignore
        }
    };

    if (titleEl) titleEl.textContent = saved;
    if (wishInput) {
        wishInput.value = saved;
        wishInput.addEventListener('input', () => commitWish(wishInput.value));
    }
    if (wishModalInput) {
        wishModalInput.value = saved;
        wishModalInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                commitWish(wishModalInput.value);
                closeModal('wish-modal');
                showToast('祈福语已更新');
            }
        });
    }

    document.getElementById('wish-mobile-btn')?.addEventListener('click', () => {
        if (wishModalInput) {
            wishModalInput.value = titleEl?.textContent || saved;
        }
        openModal('wish-modal');
        setTimeout(() => wishModalInput?.focus(), 60);
    });

    document.getElementById('save-wish-btn')?.addEventListener('click', () => {
        commitWish(wishModalInput?.value);
        closeModal('wish-modal');
        showToast('祈福语已更新');
    });
}

function startCountdown() {
    const el = document.getElementById('countdown-text');
    if (!el) return;

    const tick = () => {
        const now = new Date();
        if (now.getMonth() === 11 && now.getDate() === 25) {
            el.textContent = '圣诞快乐！Merry Christmas!';
            return;
        }
        let targetYear = now.getFullYear();
        let target = new Date(targetYear, 11, 25, 0, 0, 0, 0);
        if (now >= target) {
            target = new Date(targetYear + 1, 11, 25, 0, 0, 0, 0);
        }
        const diffSec = Math.max(0, Math.floor((target - now) / 1000));
        const days = Math.floor(diffSec / 86400);
        const hours = String(Math.floor((diffSec % 86400) / 3600)).padStart(2, '0');
        const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
        const secs = String(diffSec % 60).padStart(2, '0');
        el.textContent = `距离圣诞节还有 ${String(days).padStart(2, '0')} 天 ${hours}:${mins}:${secs}`;
    };

    tick();
    setInterval(tick, 1000);
}

/* ---------- 底部控制栏与顶部按钮 ---------- */

function setCameraBtnActive(active) {
    const cameraBtn = document.getElementById('camera-btn');
    if (!cameraBtn) return;
    const full = cameraBtn.querySelector('.label-full');
    const short = cameraBtn.querySelector('.label-short');
    if (full) full.textContent = active ? '关闭摄像头手势' : '开启摄像头手势';
    if (short) short.textContent = active ? '关闭手势' : '手势';
    if (!full && !short) cameraBtn.textContent = active ? '关闭摄像头手势' : '开启摄像头手势';
    cameraBtn.classList.toggle('is-active', active);
}

function bindBottomDock() {
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
        themeSelect.value = STATE.theme;
        themeSelect.addEventListener('change', () => {
            setTheme(themeSelect.value);
        });
    }

    document.getElementById('mobile-theme-btn')?.addEventListener('click', () => {
        setTheme(STATE.theme === 'gold' ? 'ice' : 'gold');
    });

    const morphBtn = document.getElementById('morph-btn');
    morphBtn?.addEventListener('click', toggleMorph);

    const zoomBtn = document.getElementById('zoom-photo-btn');
    zoomBtn?.addEventListener('click', () => {
        if (STATE.photoLightboxOpen) {
            exitPhotoFocus();
        } else {
            zoomPhotoByIndex(0);
        }
    });

    const musicBtn = document.getElementById('music-btn');
    musicBtn?.addEventListener('click', async () => {
        const active = await toggleMusic();
        STATE.musicPlaying = active;
        musicBtn.textContent = active ? '关闭音乐' : '打开音乐';
        musicBtn.classList.toggle('is-active', active);
        showToast(active ? '圣诞八音盒已开启' : '音乐已暂停');
    });

    const cameraBtn = document.getElementById('camera-btn');
    cameraBtn?.addEventListener('click', async () => {
        if (STATE.cameraActive) {
            stopGestures();
            setCameraBtnActive(false);
            showToast('已关闭摄像头手势');
            return;
        }
        openModal('gesture-modal');
    });

    document.getElementById('webcam-close-btn')?.addEventListener('click', () => {
        stopGestures();
        setCameraBtnActive(false);
    });

    document.getElementById('file-input')?.addEventListener('change', (e) => {
        const count = handleImageUpload(e, (n) => {
            if (n > 0) showToast(`已挂上 ${n} 张照片到圣诞树`);
        });
        if (!count) showToast('未检测到可用的图片文件');
    });

    document.getElementById('clear-photos-btn')?.addEventListener('click', async () => {
        if (photoCount() === 0) {
            await loadShijiuGallery();
            showToast('已恢复十九圣诞照片墙');
            return;
        }
        const hadCustom = hasCustomPhotos();
        if (STATE.photoLightboxOpen) exitPhotoFocus();
        clearAllPhotos();
        if (hadCustom) {
            await loadShijiuGallery();
            showToast('已清除上传照片，已恢复十九圣诞照片墙');
        } else {
            showToast('已清除树上照片，再次点击可恢复十九照片墙');
        }
    });

    document.getElementById('hide-ui-btn')?.addEventListener('click', () => {
        setUiHidden(true, { showRestorePill: true });
    });

    document.getElementById('restore-ui-pill')?.addEventListener('click', () => {
        setUiHidden(false);
    });
}

function bindTopBar() {
    document.getElementById('make-gift-btn')?.addEventListener('click', () => {
        renderGiftEditor();
        openModal('gift-editor-modal');
    });

    document.getElementById('gesture-guide-btn')?.addEventListener('click', () => {
        openModal('gesture-modal');
    });

    const fsBtn = document.getElementById('fullscreen-btn');
    fsBtn?.addEventListener('click', async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
                fsBtn.textContent = '退出全屏';
            } else {
                await document.exitFullscreen();
                fsBtn.textContent = '全屏';
            }
        } catch {
            showToast('当前浏览器限制自动全屏，可使用浏览器全屏按钮');
        }
    });

    document.addEventListener('fullscreenchange', () => {
        if (fsBtn) fsBtn.textContent = document.fullscreenElement ? '退出全屏' : '全屏';
    });
}

/* ---------- 弹窗系统（拆礼盒 / 制作礼盒 / 放大照片 / 手势引导） ---------- */

function bindModals() {
    // 通用遮罩与关闭按钮
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-close-modal');
            closeModal(id);
        });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
        backdrop.addEventListener('click', (e) => {
            if (backdrop.id === 'photo-lightbox') {
                if (e.target === backdrop || e.target.classList.contains('polaroid-stage')) {
                    exitPhotoFocus();
                }
                return;
            }
            if (e.target === backdrop) {
                closeModal(backdrop.id);
            }
        });
    });

    document.getElementById('next-gift-btn')?.addEventListener('click', () => {
        openGiftModal((currentGiftIdx + 1) % giftsData.length);
    });

    // 制作礼物盒保存与恢复默认
    document.getElementById('save-gifts-btn')?.addEventListener('click', () => {
        const rows = document.querySelectorAll('#gift-editor-list .gift-edit-row');
        rows.forEach((row, i) => {
            if (!giftsData[i]) return;
            giftsData[i].title = row.querySelector('.gift-edit-title').value.trim() || `惊喜礼盒 #${i + 1}`;
            giftsData[i].message = row.querySelector('.gift-edit-msg').value.trim() || 'Merry Christmas!';
        });
        saveGifts(giftsData);
        closeModal('gift-editor-modal');
        showToast('礼盒惊喜内容已保存，点击树下或星云中的礼盒即可拆开');
    });

    document.getElementById('reset-gifts-btn')?.addEventListener('click', () => {
        giftsData = resetGifts();
        renderGiftEditor();
        showToast('已恢复默认 6 个浪漫彩蛋文案');
    });

    // 手势引导里的一键启动摄像头
    document.getElementById('start-camera-confirm-btn')?.addEventListener('click', async () => {
        closeModal('gesture-modal');
        const statusEl = document.getElementById('status-info');
        const ok = await startGestures({
            onStatus: (msg) => {
                if (statusEl) statusEl.textContent = msg;
            },
            onToast: showToast,
            onPinchPhoto: () => {
                const total = photoCount();
                if (total > 0) zoomPhotoByIndex(Math.floor(Math.random() * total));
            },
            onModeGesture: (mode) => {
                if (STATE.photoLightboxOpen) exitPhotoFocus();
                STATE.mode = mode;
                STATE.focusTarget = null;
                syncModeButtons();
            },
        });
        if (ok) setCameraBtnActive(true);
    });

    // 拍立得高清放大灯箱控制与移动端左右滑动切图
    document.getElementById('prev-photo-btn')?.addEventListener('click', () => {
        zoomPhotoByIndex(STATE.focusIndex - 1);
    });
    document.getElementById('next-photo-btn')?.addEventListener('click', () => {
        zoomPhotoByIndex(STATE.focusIndex + 1);
    });
    document.getElementById('close-photo-btn')?.addEventListener('click', exitPhotoFocus);

    const polaroidCard = document.getElementById('polaroid-card');
    if (polaroidCard) {
        let touchStartX = 0;
        let touchStartY = 0;
        polaroidCard.addEventListener('touchstart', (e) => {
            const t = e.touches[0];
            if (!t) return;
            touchStartX = t.clientX;
            touchStartY = t.clientY;
        }, { passive: true });
        polaroidCard.addEventListener('touchend', (e) => {
            if (!STATE.photoLightboxOpen) return;
            const t = e.changedTouches[0];
            if (!t) return;
            const dx = t.clientX - touchStartX;
            const dy = t.clientY - touchStartY;
            if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                zoomPhotoByIndex(dx < 0 ? STATE.focusIndex + 1 : STATE.focusIndex - 1);
            }
        }, { passive: true });
    }
}

function renderGiftEditor() {
    const container = document.getElementById('gift-editor-list');
    if (!container) return;
    container.innerHTML = '';

    giftsData.forEach((gift, idx) => {
        const row = document.createElement('div');
        row.className = 'gift-edit-row';
        row.innerHTML = `
            <div class="gift-edit-badge">礼盒 ${idx + 1}</div>
            <input type="text" class="gift-edit-title" maxlength="32" placeholder="礼盒标题">
            <textarea class="gift-edit-msg" rows="2" maxlength="140" placeholder="拆开后展示的祝福语"></textarea>
        `;
        row.querySelector('.gift-edit-title').value = gift.title;
        row.querySelector('.gift-edit-msg').value = gift.message;
        container.appendChild(row);
    });
}

export function openGiftModal(index = 0) {
    if (!giftsData.length) return;
    currentGiftIdx = ((index % giftsData.length) + giftsData.length) % giftsData.length;
    const gift = giftsData[currentGiftIdx];

    const titleEl = document.getElementById('gift-modal-title');
    const msgEl = document.getElementById('gift-modal-message');
    const tagEl = document.getElementById('gift-modal-tag');
    const photoWrap = document.getElementById('gift-modal-photo-wrap');
    const photoImg = document.getElementById('gift-modal-photo');
    const photoBadge = document.getElementById('gift-modal-badge');
    const emblemWrap = document.getElementById('gift-modal-emblem-wrap');
    const emblemIcon = document.getElementById('gift-modal-emblem-icon');

    if (tagEl) tagEl.textContent = gift.tag || `SURPRISE GIFT #0${currentGiftIdx + 1}`;
    if (titleEl) titleEl.textContent = gift.title;
    if (msgEl) msgEl.textContent = gift.message;

    if (gift.image) {
        if (photoImg) photoImg.src = gift.image;
        if (photoBadge) photoBadge.textContent = gift.icon || '🎁';
        if (photoWrap) photoWrap.hidden = false;
        if (emblemWrap) emblemWrap.hidden = true;
    } else {
        if (emblemIcon) emblemIcon.textContent = gift.icon || '🎁';
        if (photoWrap) photoWrap.hidden = true;
        if (emblemWrap) emblemWrap.hidden = false;
    }

    openModal('gift-modal');
    spawnModalSparkles();
}

function spawnModalSparkles() {
    const host = document.getElementById('gift-sparkles');
    if (!host) return;
    host.innerHTML = '';
    for (let i = 0; i < 20; i++) {
        const dot = document.createElement('span');
        dot.className = 'sparkle-dot';
        const angle = (i / 20) * Math.PI * 2;
        const dist = 50 + Math.random() * 90;
        dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
        dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
        dot.style.animationDelay = `${Math.random() * 0.15}s`;
        host.appendChild(dot);
    }
}

export function zoomPhotoByIndex(index = 0) {
    const total = photoCount();
    if (!total) {
        showToast('树上还没有照片，先点击「挂照片到树上」吧');
        return false;
    }
    const safeIdx = ((index % total) + total) % total;
    const particle = getPhotoParticleByIndex(safeIdx);
    if (!particle) return false;

    const wasOpen = STATE.photoLightboxOpen;
    STATE.photoLightboxOpen = true;
    STATE.focusTarget = particle.mesh;
    STATE.focusIndex = safeIdx;

    const lightbox = document.getElementById('photo-lightbox');
    const card = document.getElementById('polaroid-card');
    const imgEl = document.getElementById('polaroid-lightbox-img');
    const titleEl = document.getElementById('polaroid-lightbox-title');
    const subEl = document.getElementById('polaroid-lightbox-subtitle');
    const caption = document.getElementById('photo-focus-caption');

    let imgSrc = particle.mesh.userData.rawUrl || '';
    if (!imgSrc) {
        const texImg = particle.mesh.children[1]?.material?.map?.image;
        if (texImg instanceof HTMLCanvasElement) imgSrc = texImg.toDataURL('image/jpeg', 0.92);
        else if (texImg?.src) imgSrc = texImg.src;
    }

    if (imgEl && imgSrc) {
        imgEl.src = imgSrc;
        imgEl.alt = particle.mesh.userData.title || '十九高清拍立得照片';
    }
    if (titleEl) titleEl.textContent = particle.mesh.userData.title || '圣诞回忆';
    if (subEl) subEl.textContent = particle.mesh.userData.subtitle || 'Merry Christmas';
    if (caption) caption.textContent = `${safeIdx + 1} / ${total}`;

    if (lightbox) {
        lightbox.hidden = false;
        if (!wasOpen) {
            lightbox.classList.remove('is-open');
            void lightbox.offsetWidth;
            lightbox.classList.add('is-open');
        } else if (card) {
            card.classList.remove('is-switching');
            void card.offsetWidth;
            card.classList.add('is-switching');
        }
    }

    syncModeButtons();
    return true;
}

export function exitPhotoFocus() {
    STATE.photoLightboxOpen = false;
    STATE.focusTarget = null;
    STATE.focusIndex = -1;
    if (STATE.mode === 'FOCUS') {
        STATE.mode = 'TREE';
    }
    const lightbox = document.getElementById('photo-lightbox');
    if (lightbox) {
        lightbox.classList.remove('is-open');
        lightbox.hidden = true;
    }
    syncModeButtons();
}

export function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = false;
}

export function closeModal(id) {
    if (id === 'photo-lightbox') {
        exitPhotoFocus();
        return;
    }
    const el = document.getElementById(id);
    if (el) el.hidden = true;
}

export function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((el) => {
        el.hidden = true;
        el.classList.remove('is-open');
    });
    exitPhotoFocus();
}

/* ---------- 形态、主题、隐藏 UI 统一接口 ---------- */

export function setTheme(themeId, instant = false) {
    const next = themeId === 'ice' ? 'ice' : 'gold';
    STATE.theme = next;
    if (instant) {
        STATE.themeMix = next === 'ice' ? 1 : 0;
    }
    syncThemeUI(next);
}

function syncThemeUI(themeId) {
    document.body.dataset.theme = themeId;
    document.body.style.background = THEMES[themeId].bodyBg;
    const sel = document.getElementById('theme-select');
    if (sel) sel.value = themeId;
    const mobileThemeBtn = document.getElementById('mobile-theme-btn');
    if (mobileThemeBtn) mobileThemeBtn.textContent = THEMES[themeId].label;
}

export function toggleMorph() {
    if (STATE.photoLightboxOpen) {
        exitPhotoFocus();
        STATE.mode = 'SCATTER';
    } else {
        STATE.mode = STATE.mode === 'TREE' ? 'SCATTER' : 'TREE';
        STATE.focusTarget = null;
    }
    syncModeButtons();
}

export function syncModeButtons() {
    const morphBtn = document.getElementById('morph-btn');
    if (morphBtn) {
        morphBtn.textContent = STATE.mode === 'SCATTER' ? '聚合成树' : '散开圣诞树';
    }
    const zoomBtn = document.getElementById('zoom-photo-btn');
    if (zoomBtn) {
        zoomBtn.textContent = STATE.photoLightboxOpen ? '关闭放大' : '放大照片';
    }
}

export function setUiHidden(hidden, { showRestorePill = true } = {}) {
    STATE.uiHidden = Boolean(hidden);
    document.body.classList.toggle('ui-hidden-all', STATE.uiHidden);
    const pill = document.getElementById('restore-ui-pill');
    if (pill) {
        pill.hidden = !(STATE.uiHidden && showRestorePill);
    }
}

export function showToast(msg, duration = 2600) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    container.textContent = msg;
    container.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        container.classList.remove('visible');
    }, duration);
}

function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === 'Escape') {
        closeAllModals();
        return;
    }
    if (STATE.photoLightboxOpen) {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            zoomPhotoByIndex(STATE.focusIndex - 1);
            return;
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            zoomPhotoByIndex(STATE.focusIndex + 1);
            return;
        }
    }
    if (e.code === 'Space') {
        e.preventDefault();
        toggleMorph();
        return;
    }
    switch (e.key.toLowerCase()) {
        case 'h':
            setUiHidden(!STATE.uiHidden, { showRestorePill: true });
            break;
        case 't':
            exitPhotoFocus();
            STATE.mode = 'TREE';
            syncModeButtons();
            break;
        case 's':
            exitPhotoFocus();
            STATE.mode = 'SCATTER';
            syncModeButtons();
            break;
    }
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 550);
}

export function getMusicStatus() {
    return isMusicPlaying();
}
