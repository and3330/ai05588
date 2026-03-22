import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";

export default function Settings() {
  const { data: user } = useGetMe();

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">個人設定</h1>
        <p className="mt-2 text-muted-foreground">管理您的帳號資訊與系統偏好。</p>
      </div>

      <div className="bg-card rounded-[2rem] p-8 shadow-lg shadow-black/[0.03] border border-border/50">
        <h2 className="text-xl font-bold font-display mb-6">基本資料</h2>
        
        <div className="space-y-6">
          <div>
            <label className="text-sm font-semibold text-foreground/90 font-display block mb-1.5">
              身分
            </label>
            <div className="px-4 py-3 bg-muted/30 border border-border/50 rounded-xl inline-block text-sm font-medium text-muted-foreground uppercase">
              {user?.role === 'admin' ? '管理員' : '一般學員'}
            </div>
          </div>

          <BeautifulInput 
            label="姓名"
            defaultValue={user?.name}
            disabled
          />
          
          <BeautifulInput 
            label="電子郵件"
            defaultValue={user?.email}
            disabled
          />

          <div className="pt-4">
            <BeautifulButton disabled>
              儲存變更 (開發中)
            </BeautifulButton>
          </div>
        </div>
      </div>
    </div>
  );
}
