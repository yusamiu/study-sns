import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const metadata = { title: "プライバシーポリシー | StuNs" };

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "1. 取得する情報",
    body: [
      "アカウント登録時の名前、メールアドレス、パスワード（パスワードは暗号化して保存され、元の文字列が保存されることはありません）",
      "プロフィール情報（自己紹介、アイコン画像など、利用者が任意で入力したもの）",
      "投稿内容（質問、回答、コメント、メッセージ、添付画像）",
      "フォロー関係、いいね、ブックマーク、ブロック・通報の記録",
      "安全管理のため、ログイン日時を記録します。ログイン日時は管理者のみが確認できます。",
    ],
  },
  {
    heading: "2. 利用目的",
    body: [
      "本サービスの提供（投稿の表示、通知、メッセージの送受信など）",
      "アカウントの認証と安全管理、不正利用の防止",
      "通報への対応など、利用者同士が安心して使える環境の維持",
      "サービスの改善",
    ],
  },
  {
    heading: "3. 公開範囲について",
    body: [
      "投稿は、投稿時に選択した公開範囲（全体に公開、フォロワー限定、親しい友達）に応じて表示されます。",
      "鍵アカウントを設定した場合、承認したフォロワーだけが投稿を見られます。",
      "メールアドレスが他の利用者に公開されることはありません。",
    ],
  },
  {
    heading: "4. 第三者への提供",
    body: [
      "取得した個人情報を、本人の同意なく第三者に販売・提供することはありません。ただし、法令に基づく開示請求があった場合はこの限りではありません。",
      "画像の保存など、本サービスの提供に必要な範囲で外部サービスを利用する場合があります。",
    ],
  },
  {
    heading: "5. 保存期間",
    body: [
      "取得した情報は、本サービスの提供と安全管理に必要な期間保存します。",
    ],
  },
  {
    heading: "6. 利用者の権利",
    body: [
      "自分の投稿は、アプリ内から削除できます。",
      "登録情報の確認や修正は、プロフィール画面や設定画面から行えます。",
    ],
  },
  {
    heading: "7. ポリシーの変更",
    body: [
      "本ポリシーは必要に応じて変更される場合があります。変更後の内容は、本ページに掲載した時点から効力を持ちます。",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto min-h-screen max-w-[480px] bg-white">
      <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Link href="/" aria-label="ホームに戻る" className="flex h-8 w-8 items-center justify-center">
          <ChevronLeft size={24} className="text-[#3a3a3a]" />
        </Link>
        <h1 className="text-lg font-bold">プライバシーポリシー</h1>
      </div>
      <div className="px-4 py-4">
        <p className="text-sm font-semibold text-[var(--color-primary)]">StuNs</p>
        <p className="mt-1 text-xs text-[#666]">最終更新日：2026年12月18日</p>
        {SECTIONS.map((section) => (
          <section key={section.heading} className="mt-5">
            <h2 className="text-sm font-bold text-[#3a3a3a]">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-1.5 text-sm leading-6 text-[#3a3a3a]">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        <p className="mt-8 text-center text-sm">
          <Link href="/terms" className="font-semibold text-[var(--color-primary)]">
            利用規約を見る
          </Link>
        </p>
      </div>
    </div>
  );
}
