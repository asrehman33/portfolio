import React, { useState } from 'react';

const newCaptcha = () => [Math.floor(Math.random() * 10), Math.floor(Math.random() * 10)];

const Contact: React.FC = () => {
  const [form, setForm] = useState({ nom: '', email: '', message: '', securityAnswer: '' });
  const [[a, b], setCaptcha] = useState<number[]>(newCaptcha);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (parseInt(form.securityAnswer, 10) !== a + b) {
      setStatus({ ok: false, text: 'Wrong answer to the security question. Try again.' });
      return;
    }
    try {
      const res = await fetch('https://formspree.io/f/xzbnpznz', {
        method: 'POST',
        body: JSON.stringify(form),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Request failed');
      setStatus({ ok: true, text: 'Message sent. I will get back to you soon.' });
      setForm({ nom: '', email: '', message: '', securityAnswer: '' });
      setCaptcha(newCaptcha());
    } catch {
      setStatus({ ok: false, text: 'Your message could not be sent. Try again later or email me directly.' });
    }
  };

  return (
    <div className="contact">
      <h1 className="page-title">Contact</h1>
      <p className="lead">Questions, proposals or an internship opportunity? Write to me and I'll answer quickly.</p>
      <form className="card form" onSubmit={onSubmit}>
        <label htmlFor="nom">Name</label>
        <input id="nom" name="nom" required placeholder="Your name" value={form.nom} onChange={onChange} />
        <label htmlFor="email">Email</label>
        <input id="email" type="email" name="email" required placeholder="you@example.com" value={form.email} onChange={onChange} />
        <label htmlFor="message">Message</label>
        <textarea id="message" name="message" rows={5} required placeholder="Your message" value={form.message} onChange={onChange} />
        <label htmlFor="securityAnswer">What is {a} + {b}?</label>
        <input id="securityAnswer" name="securityAnswer" inputMode="numeric" required placeholder="Your answer" value={form.securityAnswer} onChange={onChange} />
        <button type="submit" className="btn btn-primary">Send message</button>
        {status && <p role="status" className={status.ok ? 'msg ok' : 'msg err'}>{status.text}</p>}
      </form>
    </div>
  );
};

export default Contact;
