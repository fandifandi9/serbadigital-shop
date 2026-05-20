"use client"

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { isStorefrontRole } from "@/lib/authRoles"

type UserType = {
  id: string
  name: string
  email: string
  role: string
  avatar?: string
} | null

type ToastState = {
  message: string
  type?: "success" | "error"
} | null

type AppContextType = {
  /** Sesi PocketBase saat ini (termasuk admin — untuk panel admin). */
  user: UserType
  /** Hanya customer / reseller / affiliate — untuk UI toko. */
  storefrontUser: UserType
  setUser: (user: UserType) => void
  showLogin: boolean
  setShowLogin: (val: boolean) => void
  toast: ToastState
  setToast: (val: ToastState) => void
  lang: "EN" | "ID"
  setLang: (val: "EN" | "ID") => void
  ready: boolean
}

const AppContext = createContext<AppContextType | null>(null)

const mapAuthUser = (): UserType => {
  const record = pb.authStore.record as Record<string, unknown> | null

  if (!record) return null

  const rawEmail = String(record.email || "")
  const fallbackName = rawEmail.includes("@") ? rawEmail.split("@")[0] : "User"
  const resolvedName =
    String(record.name || record.username || fallbackName || "User").trim() || "User"
  const resolvedAvatar =
    String(record.avatar || record.photo || record.image || "").trim() || undefined

  return {
    id: String(record.id || ""),
    name: resolvedName,
    email: rawEmail,
    role: String(record.role || ""),
    avatar: resolvedAvatar,
  }
}

function toStorefrontUser(session: UserType): UserType {
  if (!session || !isStorefrontRole(session.role)) return null
  return session
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<UserType>(null)
  const [showLogin, setShowLogin] = useState(false)
  const [toast, setToast] = useState<ToastState>(null)
  const [lang, setLangState] = useState<"EN" | "ID">("ID")
  const [ready, setReady] = useState(false)

  const syncFromAuthStore = useCallback(() => {
    setUserState(mapAuthUser())
  }, [])

  const storefrontUser = useMemo(() => toStorefrontUser(user), [user])

  useLayoutEffect(() => {
    queueMicrotask(() => {
      const savedLang = window.localStorage.getItem("app_lang")
      syncFromAuthStore()
      setLangState(savedLang === "EN" || savedLang === "ID" ? savedLang : "ID")
      setReady(true)
    })
  }, [syncFromAuthStore])

  useEffect(() => {
    const unsub = pb.authStore.onChange(() => {
      syncFromAuthStore()
    })
    return () => unsub()
  }, [syncFromAuthStore])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "app_lang") {
        const nextLang = event.newValue === "EN" || event.newValue === "ID" ? event.newValue : "ID"
        setLangState(nextLang)
      }
    }

    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  const setUser = (nextUser: UserType) => {
    if (!nextUser) {
      pb.authStore.clear()
      setUserState(null)
      return
    }

    setUserState(nextUser)
  }

  const setLang = (value: "EN" | "ID") => {
    window.localStorage.setItem("app_lang", value)
    setLangState(value)
  }

  return (
    <AppContext.Provider
      value={{
        user,
        storefrontUser,
        setUser,
        showLogin,
        setShowLogin,
        toast,
        setToast,
        lang,
        setLang,
        ready,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)

  if (!context) {
    throw new Error("useApp must be used inside AppProvider")
  }

  return context
}
