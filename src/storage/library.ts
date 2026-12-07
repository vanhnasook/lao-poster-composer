import { brandKitRecordSchema, SCHEMA_VERSION, templateSchema } from '../domain/schemas';
import type { BrandKit } from '../domain/brand';
import type { PosterTemplate } from '../types/poster';
import { prepareStorableAssets, requireAssetIds, storePreparedAssets, syncMemoryAssets } from './assets';
import { nextMetadata, openStorage, storageErrors, writeStorage } from './db';
import { getAssetIds, invalidScene, prepareScene, remapAssetIds, toEditorScene, toEditorSource, toStoredSource } from './sceneCodec';

export type { BrandKit } from '../domain/brand';

export async function loadBrandKit(): Promise<BrandKit | undefined> {
  return storageErrors(async () => {
    const db = await openStorage();
    const stored = await db.getFromIndex('brandKits', 'isDefault', 1);
    if (!stored) return undefined;
    const parsed = brandKitRecordSchema.safeParse({ ...stored, isDefault: true });
    if (!parsed.success) throw new Error(invalidScene);
    const kit = parsed.data;
    if (kit.deletedAt !== null) return undefined;
    return {
      logo: kit.logo ? toEditorSource(kit.logo) : '',
      primary: kit.colors.primary,
      accent: kit.colors.accent,
      phone: kit.contacts.phone,
      whatsapp: kit.contacts.whatsapp,
      facebook: kit.contacts.facebookPage,
      shopName: kit.name,
    };
  });
}

export async function saveBrandKit(kit: BrandKit): Promise<void> {
  const initialLogo = kit.logo ? toStoredSource(kit.logo) : undefined;
  await writeStorage(['brandKits', 'assets'], async (transaction) => {
    const brandKits = transaction.objectStore('brandKits');
    const assetStore = transaction.objectStore('assets');
    const previous = await brandKits.index('isDefault').get(1);
    const previousKit = previous ? brandKitRecordSchema.safeParse({ ...previous, isDefault: true }) : undefined;
    if (previousKit && !previousKit.success) throw new Error(invalidScene);
    let logo = initialLogo;
    if (logo?.kind === 'asset') {
      const mapping = await syncMemoryAssets(assetStore, [logo.assetId]);
      const mappedId = mapping.get(logo.assetId);
      if (mappedId) logo = { kind: 'asset', assetId: mappedId };
    }
    const parsed = brandKitRecordSchema.safeParse({
      ...nextMetadata(previousKit?.data),
      schemaVersion: SCHEMA_VERSION,
      name: kit.shopName,
      isDefault: true,
      logo,
      colors: { primary: kit.primary, accent: kit.accent },
      contacts: { phone: kit.phone, whatsapp: kit.whatsapp, facebookPage: kit.facebook },
    });
    if (!parsed.success) throw new Error(invalidScene);
    if (logo?.kind === 'asset') await requireAssetIds(assetStore, [logo.assetId]);
    await brandKits.put({ ...parsed.data, isDefault: 1 });
  });
}

export async function listCustomTemplates(): Promise<PosterTemplate[]> {
  return storageErrors(async () => {
    const db = await openStorage();
    const templates = await db.getAll('customTemplates');
    return templates.map((value) => {
      const parsed = templateSchema.safeParse(value);
      if (!parsed.success) throw new Error(invalidScene);
      return parsed.data;
    }).filter(({ deletedAt }) => deletedAt === null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ id, name, category, presetId, badgeText, accentColor, document }) => {
        const { background, elements } = toEditorScene({ ...document, presetId });
        return { id, name, category, presetId, badgeText, accentColor, background, elements };
      });
  });
}

export async function saveCustomTemplate(template: PosterTemplate): Promise<void> {
  const { id, name, category, badgeText, accentColor } = template;
  const { document, assets } = await prepareScene(template);
  const storableAssets = await prepareStorableAssets(assets);
  await writeStorage(['customTemplates', 'assets'], async (transaction) => {
    const templates = transaction.objectStore('customTemplates');
    const assetStore = transaction.objectStore('assets');
    const previous = await templates.get(id);
    const previousTemplate = previous ? templateSchema.safeParse(previous) : undefined;
    if (previousTemplate && !previousTemplate.success) throw new Error(invalidScene);
    const mapping = await storePreparedAssets(assetStore, storableAssets);
    let remappedDocument = remapAssetIds(document, mapping);
    const memoryMapping = await syncMemoryAssets(assetStore, getAssetIds(remappedDocument));
    if (memoryMapping.size) remappedDocument = remapAssetIds(remappedDocument, memoryMapping);
    const parsed = templateSchema.safeParse({
      ...nextMetadata(previousTemplate?.data, id),
      schemaVersion: SCHEMA_VERSION,
      name,
      category,
      presetId: remappedDocument.presetId,
      badgeText,
      accentColor,
      document: remappedDocument,
      origin: previousTemplate?.data?.origin ?? 'user',
    });
    if (!parsed.success) throw new Error(invalidScene);
    await requireAssetIds(assetStore, getAssetIds(parsed.data.document));
    await templates.put(parsed.data);
  });
}
