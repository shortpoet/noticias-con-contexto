import { useSyncExternalStore } from "react";
import { AccountPanel } from "./account/AccountPanel";
import { account } from "./account/client";
import type { Item, Language } from "./catalog";
import { SharingPanel } from "./sharing/SharingPanel";

export default function GroupSharing({
  lang,
  items,
}: {
  lang: Language;
  items: Item[];
}) {
  const staticPreview = useSyncExternalStore(
    account.subscribe,
    account.serviceMissing,
  );
  const sharing = staticPreview ? {} : { account };
  return (
    <>
      {!staticPreview && <AccountPanel lang={lang} />}
      <SharingPanel lang={lang} items={items} {...sharing} />
    </>
  );
}
