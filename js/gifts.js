/**
 * 3D 礼盒彩蛋存储管理（v4 图文盲盒版，支持自定义标题与祝福语并保留配图与徽章）。
 */
import { DEFAULT_GIFTS } from './config.js';

const STORAGE_KEY = 'tesla_xmas_gifts_v4';

export function loadGifts() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return cloneDefaults();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed) || !parsed.length) return cloneDefaults();

        return DEFAULT_GIFTS.map((def, i) => ({
            ...def,
            title: String(parsed[i]?.title || def.title).slice(0, 36),
            message: String(parsed[i]?.message || def.message).slice(0, 140),
        }));
    } catch {
        return cloneDefaults();
    }
}

export function saveGifts(list) {
    try {
        const payload = list.map((item) => ({
            title: String(item.title || '').trim(),
            message: String(item.message || '').trim(),
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        return true;
    } catch {
        return false;
    }
}

export function resetGifts() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // ignore
    }
    return cloneDefaults();
}

function cloneDefaults() {
    return DEFAULT_GIFTS.map((g) => ({ ...g }));
}
