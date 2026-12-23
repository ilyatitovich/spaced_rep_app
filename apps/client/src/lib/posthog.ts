import posthog from 'posthog-js'

posthog.init('phc_B6oXG367aDsG4zkpUDRTaOghAiF0YRSHocjrsoX9LZr', {
  api_host: 'https://eu.i.posthog.com',
  defaults: '2026-08-30'
})

const params = new URLSearchParams(window.location.search)

posthog.register_once({
  first_utm_source: params.get('utm_source') ?? 'direct',
  first_utm_medium: params.get('utm_medium') ?? 'none',
  first_utm_campaign: params.get('utm_campaign') ?? 'none',
  first_utm_content: params.get('utm_content') ?? 'none',
  first_referrer: document.referrer || 'none'
})

export default posthog
