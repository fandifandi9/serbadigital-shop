import { Heading, Hr, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface NewsletterProps {
  name?: string
  title?: string
  greeting?: string
  sections?: {
    heading: string
    body: string
    ctaText?: string
    ctaUrl?: string
  }[]
  unsubscribeUrl?: string
}

export default function Newsletter({
  name = "Pelanggan",
  title = "Newsletter SERBADIGITAL",
  greeting = "",
  sections = [],
  unsubscribeUrl = "#",
}: NewsletterProps) {
  return (
    <Layout preview={title}>
      <Heading style={headingStyle}>{title}</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      {greeting && <Text style={textStyle}>{greeting}</Text>}

      {sections.map((section, i) => (
        <React.Fragment key={i}>
          {i > 0 && <Hr style={hrStyle} />}
          <Section style={sectionStyle}>
            <Text style={sectionHeading}>{section.heading}</Text>
            <Text style={textStyle}>{section.body}</Text>
            {section.ctaText && section.ctaUrl && (
              <EmailButton href={section.ctaUrl} variant="secondary">
                {section.ctaText}
              </EmailButton>
            )}
          </Section>
        </React.Fragment>
      ))}

      <Hr style={hrStyle} />

      <Text style={unsubStyle}>
        <a href={unsubscribeUrl} style={unsubLink}>Berhenti langganan</a> newsletter
      </Text>
    </Layout>
  )
}

const headingStyle: React.CSSProperties = {
  color: "#111827",
  fontSize: "24px",
  fontWeight: 700,
  margin: "0 0 16px 0",
}

const textStyle: React.CSSProperties = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "24px",
  margin: "0 0 12px 0",
}

const hrStyle: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "24px 0",
}

const sectionStyle: React.CSSProperties = {
  margin: "8px 0",
}

const sectionHeading: React.CSSProperties = {
  fontSize: "18px",
  fontWeight: 600,
  color: "#111827",
  margin: "0 0 8px 0",
}

const unsubStyle: React.CSSProperties = {
  color: "#d1d5db",
  fontSize: "11px",
  textAlign: "center" as const,
  marginTop: "8px",
}

const unsubLink: React.CSSProperties = {
  color: "#9ca3af",
  textDecoration: "underline",
}
