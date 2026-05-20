"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { pb } from "@/lib/pocketbase"
import { useApp } from "@/context/AppContext"

import BrandMark from "@/components/brand/BrandMark"
import { STOREFRONT_ROLES } from "@/lib/authRoles"

export default function AdminLoginPage() {
  const router = useRouter()
  const { user, setUser, ready } = useApp()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (ready && user?.role === "admin") {
      router.replace("/admin")
    }
  }, [ready, router, user?.role])

  const handleLogin = async () => {
    setLoading(true)

    try {
      const auth = await pb.collection("users").authWithPassword(email, password)
      const role = auth.record.role

      if (role !== "admin") {
        pb.authStore.clear()
        setUser(null)

        if (STOREFRONT_ROLES.has(role)) {
          alert("Akun user biasa silakan login lewat halaman utama")
        } else {
          alert("Akses admin ditolak")
        }

        return
      }

      setUser({
        id: auth.record.id,
        name: auth.record.name,
        email: auth.record.email,
        role,
        avatar: auth.record.avatar,
      })

      router.replace("/admin")
    } catch {
      alert("Login admin gagal")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <div className="mb-6 flex justify-center">
          <BrandMark href="/" variant="short" size="lg" />
        </div>
        <h1 className="mb-2 text-center text-2xl font-bold">Admin Login</h1>
        <p className="mb-6 text-center text-sm text-gray-500">
          Halaman ini khusus untuk akun admin
        </p>

        <input
          type="email"
          placeholder="Email admin"
          className="mb-4 w-full rounded-lg border px-4 py-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          className="mb-6 w-full rounded-lg border px-4 py-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="button"
          onClick={handleLogin}
          disabled={loading}
          className="w-full rounded-lg bg-black py-3 text-white"
        >
          {loading ? "Loading..." : "Login Admin"}
        </button>
      </div>
    </div>
  )
}
