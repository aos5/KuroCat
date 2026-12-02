import type { CatSkinConfig } from '../catSkins';

export const rigIds = ['black', 'siamese', 'ragdoll', 'orange-tabby', 'calico', 'tuxedo'] as const;
const castIds = [...rigIds, 'xiaoyuanbao'] as const;
export function castRig(id: CastId): (typeof rigIds)[number] {
  return id === 'xiaoyuanbao' ? 'tuxedo' : id;
}
export type CastId = (typeof castIds)[number];
export const castContact = .72;
export const castDuration = 5;

export function isCastSkin(skin: CatSkinConfig | null | undefined): skin is CatSkinConfig & { id: CastId } {
  return skin?.builtin === true && castIds.some(id => id === skin.id);
}
