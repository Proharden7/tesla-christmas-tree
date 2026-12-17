/**
 * 3D 礼盒彩蛋存储管理（支持自定义标题与祝福语，localStorage 持久化）。
 */
import { DEFAULT_GIFTS } from './config.js';

const STORAGE_KEY = 'tesla-xmas-gifts-v1';

export function loadGifts() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return cloneDefaults();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed) || !parsed.length) return cloneDefaults();

        // 保留 3D 盒子固有颜色，同时合并用户自定义文案
        return DEFAULT_GIFTS.map((def, i) => ({
            ...def,
            title: String(parsed[i]?.title || def.title).slice(0, 32),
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
