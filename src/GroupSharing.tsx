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
  return (
    <>
      <AccountPanel lang={lang} />
      <SharingPanel lang={lang} items={items} account={account} />
    </>
  );
}
