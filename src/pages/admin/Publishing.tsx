import { CATEGORIES, STATES } from '@/lib/directory'
import { Records } from './Records'

export function AdminLibrary() {
  return (
    <Records
      table="content"
      title="Library"
      noun="item"
      intro="Free guides, links and videos. Nothing shows on the site until “Published” is ticked."
      fields={[
        { key: 'title', label: 'Title', required: true },
        { key: 'category', label: 'Category', required: true, suggestions: ['General', 'IEP & 504', 'Your rights', 'Wellbeing', 'Crisis'] },
        { key: 'summary', label: 'Short summary', wide: true },
        { key: 'body', label: 'Text', type: 'textarea', wide: true },
        { key: 'url', label: 'Link or YouTube address (https://…)', type: 'url', wide: true },
        {
          key: 'audience',
          label: 'Who can see it',
          options: [
            { value: 'members', label: 'Free account holders' },
            { value: 'public', label: 'Everyone' },
          ],
        },
        { key: 'published', label: 'Published', type: 'checkbox' },
      ]}
      columns={[
        { head: 'Title', show: (r) => String(r.title) },
        { head: 'Category', show: (r) => String(r.category) },
        { head: 'Who', show: (r) => (r.audience === 'public' ? 'Everyone' : 'Accounts') },
        { head: 'Status', show: (r) => (r.published ? 'Published' : 'Draft') },
      ]}
      errors={{ youtube_is_public: 'YouTube videos must be visible to everyone: its rules don’t allow requiring a sign-in to watch.' }}
    />
  )
}

export function AdminDirectory() {
  return (
    <Records
      table="resources"
      title="Resource directory"
      noun="listing"
      intro="Crisis listings are visible to everyone. All others need a free account."
      fields={[
        { key: 'name', label: 'Name', required: true },
        { key: 'category', label: 'Category', options: CATEGORIES },
        { key: 'description', label: 'Description', type: 'textarea', wide: true },
        { key: 'state', label: 'State', options: [{ value: '', label: 'Nationwide' }, ...STATES.map((s) => ({ value: s, label: s }))] },
        { key: 'city', label: 'City' },
        { key: 'address', label: 'Address' },
        { key: 'phone', label: 'Phone' },
        { key: 'website', label: 'Website' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'hours', label: 'Hours' },
        { key: 'is_verified', label: 'Verified', type: 'checkbox' },
      ]}
      columns={[
        { head: 'Name', show: (r) => String(r.name) },
        { head: 'Category', show: (r) => CATEGORIES.find((c) => c.value === r.category)?.label ?? '' },
        { head: 'State', show: (r) => String(r.state ?? 'Nationwide') },
        { head: 'Verified', show: (r) => (r.is_verified ? 'Yes' : '—') },
      ]}
    />
  )
}
