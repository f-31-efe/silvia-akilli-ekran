import {createEmptyContent} from './empty-content.js';
import type {ContentData} from './types.js';
/** Yeni kurulumlarda örnek okul kayıtları oluşturulmaz. */
export function createSeedContent():ContentData { return createEmptyContent(); }
