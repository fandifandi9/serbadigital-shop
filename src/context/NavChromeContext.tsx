"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

/** Tinggi navbar (sm:pt-[4.25rem]) — dipakai hero untuk mengisi ruang saat navbar disembunyikan */
export const NAV_BAR_OFFSET_REM = 4.25

type NavChromeContextValue = {
  navVisible: boolean
  setNavVisible: (visible: boolean) => void
}

const NavChromeContext = createContext<NavChromeContextValue | null>(null)

export function NavChromeProvider({ children }: { children: ReactNode }) {
  const [navVisible, setNavVisible] = useState(true)
  return (
    <NavChromeContext.Provider value={{ navVisible, setNavVisible }}>
      {children}
    </NavChromeContext.Provider>
  )
}

export function useNavChrome() {
  const ctx = useContext(NavChromeContext)
  if (!ctx) {
    throw new Error("useNavChrome must be used within NavChromeProvider")
  }
  return ctx
}

export function useNavChromeOptional() {
  return useContext(NavChromeContext)
}
