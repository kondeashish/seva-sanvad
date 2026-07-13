'use client';

import React from 'react';
import Image from 'next/image';
import { Mail, Phone } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import { formatAppDate } from '@/lib/i18n-format';

const footerLinks = [
  { key: 'home', href: '/' },
  { key: 'submitFeedback', href: '/feedback/submit' },
  { key: 'trackFeedback', href: '/feedback/track' },
  { key: 'contactUs', href: '/contact' },
  { key: 'privacyPolicy', href: '/privacy' },
  { key: 'termsOfService', href: '/terms' },
  { key: 'accessibility', href: '/accessibility' },
] as const;

export function Footer() {
  const locale = useLocale() as AppLocale;
  const tHome = useTranslations('home');
  const tFooter = useTranslations('footer');

  return (
    <footer className="bg-gray-900 text-white">
      <div className="container-government py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          {/* Brand + contact */}
          <div className="max-w-sm">
            <Link href="/" className="flex items-center gap-3">
              <Image
                src="/assets/images/logo_MH.png"
                alt="Maharashtra Government Logo"
                width={40}
                height={40}
                className="h-10 w-10"
              />
              <div>
                <h3 className="text-lg font-bold">{tHome('title')}</h3>
                <p className="text-sm text-gray-400">{tHome('subtitle')}</p>
              </div>
            </Link>

            <p className="mt-4 text-sm leading-relaxed text-gray-400">
              {tFooter('description')}
            </p>

            <div className="mt-4 space-y-2 text-sm text-gray-400">
              <a
                href="mailto:support@seva-sanvad.maharashtra.gov.in"
                className="flex items-center gap-2 transition-colors hover:text-white"
              >
                <Mail className="h-4 w-4 text-primary-300" />
                support@seva-sanvad.maharashtra.gov.in
              </a>
              <a
                href="tel:+912222020000"
                className="flex items-center gap-2 transition-colors hover:text-white"
              >
                <Phone className="h-4 w-4 text-primary-300" />
                +91-22-2202-0000
              </a>
            </div>
          </div>

          {/* Essential links */}
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm"
          >
            {footerLinks.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                className="text-gray-400 transition-colors hover:text-white"
              >
                {tFooter(`links.${l.key}`)}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-gray-800 pt-6 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {tFooter('governmentOfMaharashtra')}.
            {tFooter('allRightsReserved')}
          </p>
          <p>
            {tFooter('lastUpdated')}
            {formatAppDate(new Date(), locale)}
          </p>
        </div>
      </div>
    </footer>
  );
}
