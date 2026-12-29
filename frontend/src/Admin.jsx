import { useEffect, useState } from 'react';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip
} from 'recharts';

import {
  Eye,
  EyeOff,
  LogOut,
  Trash2,
  X
} from 'lucide-react';

import { api, CATS, STATUS } from './api.js';


export default function Admin() {

  // States
  const [auth, setAuth] = useState(null);
  const [tab, setTab] = useState('Dashboard');

  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState({});

  const [item, setItem] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const [login, setLogin] = useState({
    email: '',
    password: ''
  });

  const [show, setShow] = useState(false);
  const [isSignup, setIsSignup] = useState(false);


  // Error handling
  const run = async (fn) => {

    try {
      setError('');
      await fn();

    } catch (e) {

      if (e.status === 401) {
        setAuth(false);
        setItem(null);
      }

      setError(e.message);
    }
  };


  // Load dashboard data
  const load = () => run(async () => {

    const params = new URLSearchParams(
      tab === 'Feedback' ? filter : {}
    );

    const [s, r] = await Promise.all([
      api('/admin/stats'),
      api('/admin/feedback?' + params)
    ]);

    setStats(s);
    setRows(r);
    setAuth(true);

  });


  // Load data when tab or filters change
  useEffect(() => {
    load();
  }, [tab, filter]);


  // Open feedback details
  const open = (id) => run(async () => {

    setNote('');

    const data = await api('/admin/feedback/' + id);

    setItem(data);

  });


  // Admin login and public signup screen
  if (!auth) {
    return (
      <form
        className="card max-w-sm mx-auto mt-24 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            if (isSignup) {
              await api('/admin/signup', 'POST', login);
              setIsSignup(false);
              setLogin({ ...login, password: '' });
              setError('Account created successfully. Please log in.');
              return;
            }
            await api('/admin/login', 'POST', login);
            setLogin({ email: '', password: '' });
            await load();
          });
        }}
      >
        <h1 className="text-2xl font-bold">{isSignup ? 'Create admin account' : 'Admin login'}</h1>
        {isSignup && (
          <p className="text-sm text-amber-700 bg-amber-50 rounded-lg p-3">
            Anyone who creates an account gets full access to the admin dashboard and all feedback records.
          </p>
        )}
        <input
          className="input"
          type="email"
          placeholder="Email"
          autoComplete="email"
          required
          value={login.email}
          onChange={(e) => setLogin({ ...login, email: e.target.value })}
        />
        <div className="relative">
          <input
            className="input"
            type={show ? 'text' : 'password'}
            placeholder="Password (minimum 8 characters)"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            minLength={8}
            maxLength={72}
            required
            value={login.password}
            onChange={(e) => setLogin({ ...login, password: e.target.value })}
          />
          <button
            type="button"
            aria-label="Show or hide password"
            className="absolute right-3 top-3"
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {error && error !== 'Please log in' && (
          <p role="alert" className={error.startsWith('Account created') ? 'text-green-700' : 'text-red-600'}>
            {error}
          </p>
        )}
        <button className="btn w-full">{isSignup ? 'Create account' : 'Log in'}</button>
        <p className="text-sm text-center">
          {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className="font-semibold text-violet-700 underline"
            onClick={() => {
              setIsSignup(!isSignup);
              setError('');
              setLogin({ email: login.email, password: '' });
            }}
          >
            {isSignup ? 'Log in' : 'Sign up'}
          </button>
        </p>
      </form>
    );
  }

  // Filter dropdown
  const select = (key, label, options) => (

    <select
      className="input"
      aria-label={label}
      value={filter[key] || ''}

      onChange={(e) =>
        setFilter({
          ...filter,
          [key]: e.target.value
        })
      }
    >

      <option value="">
        {label}
      </option>

      {options.map((option) => (

        <option key={option}>
          {option}
        </option>

      ))}

    </select>

  );


  // Chart component
  const chart = (title, data, line) => {

    const ChartComponent = line ? LineChart : BarChart;

    return (

      <div className="card">

        <h3 className="font-semibold mb-3">
          {title}
        </h3>

        <ResponsiveContainer width="100%" height={220}>

          <ChartComponent data={data}>

            <XAxis dataKey="name" />

            <YAxis
              allowDecimals={false}
              width={30}
            />

            <Tooltip />

            {line ? (

              <Line
                dataKey="count"
                stroke="#5b45d6"
                strokeWidth={3}
              />

            ) : (

              <Bar
                dataKey="count"
                fill="#5b45d6"
                radius={6}
              />

            )}

          </ChartComponent>

        </ResponsiveContainer>

      </div>

    );

  };


  // Main admin dashboard
  return (

    <div className="max-w-6xl mx-auto p-4 md:p-8">


      {/* Navigation */}

      <nav className="flex flex-wrap gap-3 items-center mb-6">

        <b className="text-xl mr-auto">
          FeedbackHub admin
        </b>


        {['Dashboard', 'Feedback'].map((t) => (

          <button
            key={t}
            onClick={() => setTab(t)}

            className={
              tab === t
                ? 'btn'
                : 'card !py-2'
            }
          >

            {t}

          </button>

        ))}


        <button
          aria-label="Log out"
          title="Log out"
          className="card !py-2"

          onClick={() => run(async () => {

            await api('/admin/logout', 'POST');

            setAuth(false);

          })}
        >

          <LogOut size={18} />

        </button>

      </nav>


      {/* Error message */}

      {error && (

        <p
          role="alert"
          className="text-red-600 mb-3"
        >

          {error}

        </p>

      )}


      {/* Dashboard statistics */}

      {tab === 'Dashboard' && stats && (

        <>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">

            {[
              ['Total feedback', 'total'],
              ['Complaints', 'complaints'],
              ['Pending', 'pending'],
              ['In progress', 'progress'],
              ['Resolved', 'resolved'],
              ['Average rating', 'average']
            ].map(([label, key]) => (

              <div
                key={key}
                className="card"
              >

                <div className="text-3xl font-bold">

                  {stats.totals[key] ?? 0}

                </div>

                <div className="text-xs text-slate-500 mt-1">

                  {label}

                </div>

              </div>

            ))}

          </div>


          {/* Dashboard charts */}

          <div className="grid md:grid-cols-2 gap-4 mb-4">

            {chart('Trend (30 days)', stats.trend, true)}

            {chart('Ratings', stats.ratings)}

            {chart('Categories', stats.categories)}

            {chart('Monthly', stats.monthly)}

          </div>

        </>

      )}


      {/* Feedback filters */}

      {tab === 'Feedback' && (

        <div className="grid md:grid-cols-4 gap-3 mb-4">


          <input
            className="input"
            placeholder="Name, email or reference ID"
            value={filter.search || ''}

            onChange={(e) =>
              setFilter({
                ...filter,
                search: e.target.value
              })
            }
          />


          {select('category', 'All categories', CATS)}

          {select('rating', 'All ratings', [1, 2, 3, 4, 5])}

          {select('status', 'All statuses', STATUS)}


          {['from', 'to'].map((key) => (

            <label
              key={key}
              className="text-xs"
            >

              {key === 'from' ? 'From date' : 'To date'}

              <input
                type="date"
                className="input"
                value={filter[key] || ''}

                onChange={(e) =>
                  setFilter({
                    ...filter,
                    [key]: e.target.value
                  })
                }
              />

            </label>

          ))}


          <select
            className="input"
            aria-label="Sort"
            value={filter.sort || 'newest'}

            onChange={(e) =>
              setFilter({
                ...filter,
                sort: e.target.value
              })
            }
          >

            <option value="newest">Newest</option>

            <option value="oldest">Oldest</option>

            <option value="high">Highest rating</option>

            <option value="low">Lowest rating</option>

          </select>


          <button
            className="card !py-2"
            onClick={() => setFilter({})}
          >

            Clear filters

          </button>

        </div>

      )}


      {/* Feedback table */}

      <div className="card overflow-x-auto">

        <h3 className="font-semibold mb-3">

          {tab === 'Dashboard'
            ? 'Recent feedback'
            : `${rows.length} results`
          }

        </h3>


        <table className="w-full text-sm text-left whitespace-nowrap">

          <thead>

            <tr className="text-slate-500">

              {[
                'Customer',
                'Category',
                'Rating',
                'Subject',
                'Date',
                'Status',
                'Actions'
              ].map((heading) => (

                <th
                  key={heading}
                  className="p-2"
                >

                  {heading}

                </th>

              ))}

            </tr>

          </thead>


          <tbody>

            {rows.slice(
              0,
              tab === 'Dashboard' ? 5 : rows.length
            ).map((row) => (

              <tr
                key={row.id}
                className="border-t border-violet-100"
              >

                <td className="p-2">
                  {row.name || 'Anonymous'}
                </td>

                <td className="p-2">
                  {row.category}
                </td>

                <td className="p-2">
                  {row.rating}/5
                </td>

                <td className="p-2 max-w-56 truncate">
                  {row.subject}
                </td>

                <td className="p-2">
                  {new Date(row.created_at).toLocaleDateString()}
                </td>

                <td className="p-2">
                  {row.status}
                </td>

                <td className="p-2">

                  <button
                    className="text-violet-700 font-semibold"
                    onClick={() => open(row.id)}
                  >

                    View

                  </button>

                </td>

              </tr>

            ))}

          </tbody>

        </table>


        {!rows.length && (

          <p className="p-4 text-slate-500">
            No feedback found.
          </p>

        )}

      </div>


      {/* Feedback details panel */}

      {item && (

        <div className="fixed inset-0 bg-black/50 flex justify-end">

          <div className="bg-white w-full max-w-lg p-6 overflow-y-auto space-y-3">


            <button
              aria-label="Close"
              className="float-right"
              onClick={() => setItem(null)}
            >

              <X />

            </button>


            <h2 className="text-xl font-bold break-words">

              {item.subject}

            </h2>


            <p className="text-sm text-slate-500">

              {item.reference_id},
              {item.category},
              {item.rating}/5,
              {new Date(item.created_at).toLocaleString()}

            </p>


            <p className="text-sm break-words">

              {item.is_anonymous
                ? 'Anonymous'
                : `${item.name}, ${item.phone}, ${item.email}`
              }

            </p>


            <p className="whitespace-pre-wrap break-words">

              {item.message}

            </p>


            {/* Update feedback status */}

            <label className="block text-sm">

              Status

              <select
                className="input"
                value={item.status}

                onChange={(e) => run(async () => {

                  await api(
                    '/admin/feedback/' + item.id,
                    'PATCH',
                    { status: e.target.value }
                  );

                  await open(item.id);

                  await load();

                })}
              >

                {STATUS.map((status) => (

                  <option key={status}>
                    {status}
                  </option>

                ))}

              </select>

            </label>


            {/* Internal notes */}

            <h3 className="font-semibold">
              Internal notes
            </h3>


            {item.notes.map((n) => (

              <p
                key={n.id}
                className="bg-violet-50 rounded-lg p-3 text-sm break-words"
              >

                {n.note}

              </p>

            ))}


            <textarea
              className="input"
              maxLength={1000}
              value={note}

              onChange={(e) => setNote(e.target.value)}
            />


            <button
              className="btn"
              disabled={!note.trim()}

              onClick={() => run(async () => {

                await api(
                  `/admin/feedback/${item.id}/notes`,
                  'POST',
                  { note }
                );

                await open(item.id);

              })}
            >

              Add note

            </button>


            {/* Delete feedback */}

            <button
              className="flex gap-2 text-red-600 pt-4"

              onClick={() =>
                confirm('Delete this feedback permanently?') &&
                run(async () => {

                  await api(
                    '/admin/feedback/' + item.id,
                    'DELETE'
                  );

                  setItem(null);

                  await load();

                })
              }
            >

              <Trash2 size={18} />

              Delete

            </button>


            {error && (

              <p className="text-red-600">
                {error}
              </p>

            )}

          </div>

        </div>

      )}

    </div>

  );

}
