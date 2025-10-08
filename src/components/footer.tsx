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
      {/* Main Footer Content - Mobile responsive */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
        {/* Top Section - Mobile responsive grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mb-6 sm:mb-8">
          {/* Brand Section - Mobile responsive */}
          <div className="space-y-3 sm:space-y-4 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8 bg-gray-900 rounded flex items-center justify-center">
                <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-gray-900 tracking-wider">
                MONARCH LABS
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-xs">
              TRANSFORMING SPOKEN THOUGHTS INTO MEANINGFUL INSIGHTS WITH 
              CUTTING-EDGE AI TECHNOLOGY
            </p>
            <div className="flex items-center gap-2 sm:gap-4">
              {socialLinks.map((link) => (
                <Button
                  key={link.name}
                  variant="ghost"
                  size="sm"
                  asChild
                  className="p-1.5 sm:p-2 hover:bg-gray-100 touch-manipulation"
                >
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-600 hover:text-gray-900"
                    aria-label={link.name}
                  >
                    <link.icon className="w-3 h-3 sm:w-4 sm:h-4" />
                  </a>
                </Button>
              ))}
            </div>
          </div>

          {/* Quick Links - Mobile responsive */}
          <div className="space-y-3 sm:space-y-4">
            <h4 className="text-xs sm:text-sm font-bold text-gray-900 tracking-wider">
              QUICK LINKS
            </h4>
            <ul className="space-y-1 sm:space-y-2">
              {quickLinks.map((link) => (
                <li key={link.name}>
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="p-0 h-auto text-xs sm:text-sm text-gray-600 hover:text-gray-900 justify-start touch-manipulation"
                  >
                    <a href={link.href} className="flex items-center gap-1 sm:gap-2">
                      <link.icon className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{link.name}</span>
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          {/* Features - Mobile responsive */}
          <div className="space-y-3 sm:space-y-4">
            <h4 className="text-xs sm:text-sm font-bold text-gray-900 tracking-wider">
              FEATURES
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {features.map((feature, index) => (
                <span
                  key={index}
                  className="text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded border text-center sm:text-left"
                >
                  {feature}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Expandable Technical Info - Mobile responsive */}
        <Card className="bg-gray-50 border-gray-200">
          <Button
            variant="ghost"
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full justify-between p-3 sm:p-4 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 touch-manipulation"
          >
            <span>TECHNICAL SPECIFICATIONS</span>
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
          
          {isExpanded && (
            <div className="px-3 sm:px-4 pb-3 sm:pb-4 border-t border-gray-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 pt-3 sm:pt-4">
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
                <div className="sm:col-span-2 lg:col-span-1">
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

        {/* Bottom Section - Mobile responsive */}
        <div className="mt-6 sm:mt-8 pt-4 sm:pt-6 border-t border-gray-200">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-4">
            <div className="text-xs text-gray-500 text-center sm:text-left">
              © {currentYear} MONARCH LABS. ALL RIGHTS RESERVED.
            </div>
            <div className="flex items-center gap-3 sm:gap-6 text-xs text-gray-500">
              <span>VERSION 1.0.0</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">BUILD {process.env.NEXT_PUBLIC_BUILD_ID || 'DEV'}</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">STATUS: OPERATIONAL</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
