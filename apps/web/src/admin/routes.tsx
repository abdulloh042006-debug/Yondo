import './admin.css';
import { Link, Route, Routes } from 'react-router-dom';
import { t } from '../i18n';
import { Empty } from '../ui/feedback';
import { ApplicationDetail, Applications } from './Applications';
import { Dashboard } from './Dashboard';
import { AdminBookings, AuditLog } from './Lists';
import { AdminPayments } from './Payments';
import { Safety } from './Safety';
import { AdminLayout } from './shared';
import { Deletions, SupportQueue } from './Support';
import { Users } from './Users';

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="applications" element={<Applications />} />
        <Route path="applications/:id" element={<ApplicationDetail />} />
        <Route path="safety" element={<Safety />} />
        <Route path="users" element={<Users />} />
        <Route path="support" element={<SupportQueue />} />
        <Route path="deletions" element={<Deletions />} />
        <Route path="bookings" element={<AdminBookings />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="audit" element={<AuditLog />} />
      </Route>
      <Route path="*" element={
        <Empty title={t('app.notFound.title')} action={<Link className="btn" to="/admin">{t('admin.title')}</Link>}>
          {t('app.notFound.body')}
        </Empty>
      } />
    </Routes>
  );
}
