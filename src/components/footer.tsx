'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { 
  Github, 
  Twitter, 
  Linkedin, 
  Mail, 
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Code,
  Shield,
  Zap
} from 'lucide-react'

interface FooterProps {
  className?: string
}

export function Footer({ className = '' }: FooterProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  const currentYear = new Date().getFullYear()

  const quickLinks = [
    { name: 'Documentation', href: '#', icon: Code },
    { name: 'API Reference', href: '#', icon: ExternalLink },
    { name: 'Privacy Policy', href: '#', icon: Shield },
    { name: 'Terms of Service', href: '#', icon: Shield },
  ]

  const socialLinks = [
    { name: 'GitHub', href: 'https://github.com', icon: Github },
    { name: 'Twitter', href: 'https://twitter.com', icon: Twitter },
    { name: 'LinkedIn', href: 'https://linkedin.com', icon: Linkedin },
    { name: 'Email', href: 'mailto:contact@monarchlabs.com', icon: Mail },
  ]

  const features = [
    'AI-Powered Transcription',
    'Intelligent Summarization',
    'Voice Analytics',
    'Export Capabilities',
    'Real-time Processing',
    'Secure Storage'
  ]

  return (
    <footer className={`bg-white border-t border-gray-200 ${className}`}>
      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Top Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Brand Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gray-900 rounded flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 tracking-wider">
                MONARCH LABS
              </h3>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed max-w-xs">
              TRANSFORMING SPOKEN THOUGHTS INTO MEANINGFUL INSIGHTS WITH 
              CUTTING-EDGE AI TECHNOLOGY
            </p>
            <div className="flex items-center gap-4">
              {socialLinks.map((link) => (
                <Button
                  key={link.name}
                  variant="ghost"
                  size="sm"
                  asChild
                  className="p-2 hover:bg-gray-100"
                >
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-600 hover:text-gray-900"
                    aria-label={link.name}
                  >
                    <link.icon className="w-4 h-4" />
                  </a>
                </Button>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-gray-900 tracking-wider">
              QUICK LINKS
            </h4>
            <ul className="space-y-2">
              {quickLinks.map((link) => (
                <li key={link.name}>
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="p-0 h-auto text-sm text-gray-600 hover:text-gray-900 justify-start"
                  >
                    <a href={link.href} className="flex items-center gap-2">
                      <link.icon className="w-3 h-3" />
                      {link.name}
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          {/* Features */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-gray-900 tracking-wider">
              FEATURES
            </h4>
            <div className="grid grid-cols-2 gap-1">
              {features.map((feature, index) => (
                <span
                  key={index}
                  className="text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded border"
                >
                  {feature}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Expandable Technical Info */}
        <Card className="bg-gray-50 border-gray-200">
          <Button
            variant="ghost"
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full justify-between p-4 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            <span>TECHNICAL SPECIFICATIONS</span>
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
          
          {isExpanded && (
            <div className="px-4 pb-4 border-t border-gray-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                <div>
                  <h5 className="text-xs font-bold text-gray-900 mb-2 tracking-wider">
                    AUDIO PROCESSING
                  </h5>
                  <ul className="text-xs text-gray-600 space-y-1">
                    <li>• SUPPORTS: WEBM, WAV, MP3, OGG</li>
                    <li>• MAX SIZE: 25MB</li>
                    <li>• REAL-TIME TRANSCRIPTION</li>
                    <li>• NOISE REDUCTION</li>
                  </ul>
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 mb-2 tracking-wider">
                    AI CAPABILITIES
                  </h5>
                  <ul className="text-xs text-gray-600 space-y-1">
                    <li>• OPENAI WHISPER API</li>
                    <li>• GPT-4 SUMMARIZATION</li>
                    <li>• CONTEXT-AWARE ANALYSIS</li>
                    <li>• MULTI-LANGUAGE SUPPORT</li>
                  </ul>
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 mb-2 tracking-wider">
                    SECURITY & PRIVACY
                  </h5>
                  <ul className="text-xs text-gray-600 space-y-1">
                    <li>• END-TO-END ENCRYPTION</li>
                    <li>• GDPR COMPLIANT</li>
                    <li>• LOCAL PROCESSING</li>
                    <li>• SECURE STORAGE</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Bottom Section */}
        <div className="mt-8 pt-6 border-t border-gray-200">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-xs text-gray-500">
              © {currentYear} MONARCH LABS. ALL RIGHTS RESERVED.
            </div>
            <div className="flex items-center gap-6 text-xs text-gray-500">
              <span>VERSION 1.0.0</span>
              <span>•</span>
              <span>BUILD {process.env.NEXT_PUBLIC_BUILD_ID || 'DEV'}</span>
              <span>•</span>
              <span>STATUS: OPERATIONAL</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
