import { useState, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface NotificationData {
  name: string;
  region: string;
  action: string;
  timeAgo: string;
}

const regions = [
  { name: "台灣", flag: "🇹🇼" },
  { name: "香港", flag: "🇭🇰" },
  { name: "馬來西亞", flag: "🇲🇾" },
  { name: "新加坡", flag: "🇸🇬" },
  { name: "日本", flag: "🇯🇵" },
  { name: "澳門", flag: "🇲🇴" },
];

const chineseNames3 = [
  "林小", "陳志", "王美", "李建", "張雅", "劉俊", "黃淑", "吳宗",
  "周怡", "楊子", "趙家", "許文", "鄭詠", "蔡佳", "謝承", "洪瑞",
  "蕭敏", "呂品", "邱柏", "何秀", "曾嘉", "賴思", "彭育", "傅奕",
  "葉承", "沈佩", "羅亦", "潘宇", "范逸", "郭姿",
];

const chineseNames2 = [
  "林", "陳", "王", "李", "張", "劉", "黃", "吳",
  "周", "楊", "趙", "許", "鄭", "蔡", "謝", "洪",
];

const englishNames = [
  "A**ce", "J**n", "M**k", "S**ah", "D**id", "E**ly", "R**ert", "J**ie",
  "K**in", "L**a", "T**as", "S**on", "C**is", "N**cy", "P**er", "M**ia",
  "J**es", "O**via", "R**an", "H**en", "B**ce", "V**ki", "W**dy", "G**ce",
  "F**nk", "I**ne", "St**e", "L**cy", "T**ny", "A**on",
];

const myNames = [
  "Ah K**", "Ah L**", "Ah H**", "Ah M**",
  "T**", "L**", "W**", "S**",
];

const jpNames = [
  "田中", "山田", "鈴木", "佐藤", "高橋",
  "渡邊", "伊藤", "中村", "小林", "加藤",
];

const timeAgoOptions = [
  "剛剛", "1 分鐘前", "2 分鐘前", "3 分鐘前", "5 分鐘前",
  "8 分鐘前", "10 分鐘前", "12 分鐘前", "15 分鐘前",
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateNotification(action: string): NotificationData {
  const region = pickRandom(regions);
  let name: string;

  if (region.name === "馬來西亞") {
    name = Math.random() > 0.5 ? pickRandom(myNames) : pickRandom(chineseNames3);
  } else if (region.name === "日本") {
    name = pickRandom(jpNames) + "**";
  } else if (region.name === "香港" || region.name === "澳門") {
    name = Math.random() > 0.4 ? pickRandom(chineseNames2) + "**" : pickRandom(englishNames);
  } else if (region.name === "新加坡") {
    name = Math.random() > 0.5 ? pickRandom(englishNames) : pickRandom(chineseNames3);
  } else {
    name = Math.random() > 0.3 ? pickRandom(chineseNames3) : pickRandom(englishNames);
  }

  return {
    name,
    region: `${region.flag} ${region.name}`,
    action,
    timeAgo: pickRandom(timeAgoOptions),
  };
}

export function SocialProofToast({ action }: { action: string }) {
  const [notification, setNotification] = useState<NotificationData | null>(null);
  const [visible, setVisible] = useState(false);

  const showNext = useCallback(() => {
    const data = generateNotification(action);
    setNotification(data);
    setVisible(true);
    setTimeout(() => setVisible(false), 3500);
  }, [action]);

  useEffect(() => {
    const initialDelay = setTimeout(() => {
      showNext();
    }, 3000 + Math.random() * 2000);

    const interval = setInterval(() => {
      showNext();
    }, 5000 + Math.random() * 2000);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(interval);
    };
  }, [showNext]);

  return (
    <div className="fixed top-20 sm:top-auto sm:bottom-4 left-3 sm:left-4 z-[9999] pointer-events-none" style={{ maxWidth: "min(320px, calc(100vw - 24px))" }}>
      <AnimatePresence>
        {visible && notification && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            className="pointer-events-auto bg-white/95 backdrop-blur-sm rounded-xl shadow-lg shadow-black/15 border border-gray-100 px-4 py-3 flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0">
              <span className="text-lg">🎉</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">
                {notification.name}
                <span className="text-xs font-normal text-gray-500 ml-1.5">{notification.region}</span>
              </p>
              <p className="text-xs text-primary font-medium">{notification.action}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{notification.timeAgo}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
