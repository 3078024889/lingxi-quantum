"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LxText from "@/components/LxText";

export default function ContinueDocumentAfterSignIn({ disabled, onContinue }: {
  disabled?: boolean;
  onContinue: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="mt-3 flex flex-wrap gap-2 text-sm">
      <Link className="rounded-xl border px-4 py-2" href={`/account?next=${encodeURIComponent(pathname || "/tools")}`} target="_blank" rel="noopener noreferrer">
        <LxText zh="打开登录页" en="Open sign-in" ja="ログイン画面を開く" ko="로그인 페이지 열기" fr="Ouvrir la connexion" de="Anmeldung öffnen" es="Abrir inicio de sesión" pt="Abrir página de login" ar="افتح صفحة تسجيل الدخول" />
      </Link>
      <button type="button" className="rounded-xl border px-4 py-2" disabled={disabled} onClick={onContinue}>
        <LxText zh="继续使用已选文件" en="Continue with selected files" ja="選択したファイルで続ける" ko="선택한 파일로 계속" fr="Continuer avec les fichiers sélectionnés" de="Mit ausgewählten Dateien fortfahren" es="Continuar con los archivos seleccionados" pt="Continuar com os arquivos selecionados" ar="تابع باستخدام الملفات المحددة" />
      </button>
    </div>
  );
}
