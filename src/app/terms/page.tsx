import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const metadata = { title: "利用規約 | StuNs" };

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "1. サービスについて",
    body: [
      "StuNs（以下「本サービス」）は、学習に関する質問や回答を投稿し、利用者同士で学び合うためのサービスです。科目ごとの質問、回答・コメント、いいね、ブックマーク、フォロー、ダイレクトメッセージ（DM）、通知などの機能があります。",
      "本サービスを利用することで、本規約に同意したものとみなします。",
    ],
  },
  {
    heading: "2. アカウント",
    body: [
      "登録の際は、正確な情報を入力してください。アカウントの管理は利用者本人の責任で行ってください。",
      "パスワードは他人に知られないよう管理し、第三者にアカウントを貸与・譲渡しないでください。パスワードは設定画面から変更できます。変更した場合、他の端末でのログインは無効になります。",
      "パスワードを忘れた場合は、登録したメールアドレス宛に再設定用のリンクを送信する機能を利用できます（メール送信の設定が有効な場合に限ります）。再設定が完了すると、既存のログインはすべて無効になります。",
      "アカウントは設定画面から削除できます。削除すると、投稿・回答・コメント・いいね・フォロー関係・通知・ログイン記録などの関連データも削除されます。DMは会話ごと削除されるため、相手側の画面からもその会話は見られなくなります。削除したアカウントとデータは復元できません。",
    ],
  },
  {
    heading: "3. 投稿内容",
    body: [
      "質問・回答・コメント・メッセージなどの投稿内容は、投稿した利用者本人が責任を負います。",
      "投稿する際は、著作権など他人の権利を侵害しないよう注意してください。教科書や問題集の文章・画像をそのまま転載する行為は避けてください。",
      "自分の投稿は、科目・タイトル・本文・画像・公開範囲をあとから編集できます。編集した投稿には「編集済み」と表示されます。質問者は、回答の中からベストアンサーを選ぶことができます。",
      "投稿の公開範囲（全体に公開、フォロワー限定、親しい友達）は投稿時に選択でき、編集で変更もできます。公開範囲を狭めた場合、それまで見られていた利用者も見られなくなります。",
    ],
  },
  {
    heading: "4. 禁止事項",
    body: [
      "他人への誹謗中傷、嫌がらせ、差別的な表現",
      "個人情報（住所、電話番号、学校名と氏名の組み合わせなど）を本人の同意なく公開すること",
      "なりすまし、虚偽の情報の投稿",
      "スパム、宣伝・勧誘を目的とした投稿",
      "試験や課題における不正行為を助長する利用",
      "他の利用者のアカウントへの不正アクセス、パスワード再設定機能の悪用",
      "法令または公序良俗に反する行為、本サービスの運営を妨げる行為",
    ],
  },
  {
    heading: "5. 通報・ブロックと投稿の削除・利用制限",
    body: [
      "不適切な投稿や利用者を見つけた場合は、アプリ内の通報機能からお知らせください。通報の内容は管理者が確認し、対応を判断します。すべての通報への対応や結果の通知を保証するものではありません。",
      "特定の利用者とのやり取りを避けたい場合は、ブロック機能を利用できます。",
      "本規約に違反する投稿は、予告なく削除する場合があります。違反が繰り返される場合、アカウントの利用を制限・停止する場合があります。",
      "通知の種類（フォロー、いいね、コメントなど）ごとに、通知を受け取るかどうかを設定画面で変更できます。",
    ],
  },
  {
    heading: "6. 免責事項",
    body: [
      "投稿された回答の正確性は保証されません。学習の参考として利用し、重要な判断は教科書や先生の指導などで確認してください。",
      "本サービスの利用により生じた損害について、運営者は故意または重大な過失がある場合を除き、責任を負いません。",
    ],
  },
  {
    heading: "7. サービスの変更・終了",
    body: [
      "本サービスの内容は、予告なく変更・終了する場合があります。",
    ],
  },
  {
    heading: "8. 規約の変更",
    body: [
      "本規約は必要に応じて変更される場合があります。変更後の規約は、本ページに掲載した時点から効力を持ちます。",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto min-h-screen max-w-[480px] bg-white">
      <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Link href="/" aria-label="ホームに戻る" className="flex h-8 w-8 items-center justify-center">
          <ChevronLeft size={24} className="text-[#3a3a3a]" />
        </Link>
        <h1 className="text-lg font-bold">利用規約</h1>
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
          <Link href="/privacy" className="font-semibold text-[var(--color-primary)]">
            プライバシーポリシーを見る
          </Link>
        </p>
      </div>
    </div>
  );
}
