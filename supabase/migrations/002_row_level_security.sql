-- Row Level Security (RLS) Policies for Quality Assurance Module

-- Enable RLS on all tables
ALTER TABLE schemas ENABLE ROW LEVEL SECURITY;
ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE portals ENABLE ROW LEVEL SECURITY;
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE features ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE entity_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Schemas policies
CREATE POLICY "Users can read all schemas" 
  ON schemas FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create schemas" 
  ON schemas FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update schemas" 
  ON schemas FOR UPDATE 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete schemas" 
  ON schemas FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Datasets policies
CREATE POLICY "Users can read all datasets" 
  ON datasets FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create datasets" 
  ON datasets FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update datasets" 
  ON datasets FOR UPDATE 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete datasets" 
  ON datasets FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Portals policies
CREATE POLICY "Users can read all portals" 
  ON portals FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create portals" 
  ON portals FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update portals" 
  ON portals FOR UPDATE 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete portals" 
  ON portals FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Routes policies
CREATE POLICY "Users can read all routes" 
  ON routes FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create routes" 
  ON routes FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update routes" 
  ON routes FOR UPDATE 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete routes" 
  ON routes FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Features policies
CREATE POLICY "Users can read all features" 
  ON features FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create features" 
  ON features FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update features" 
  ON features FOR UPDATE 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete features" 
  ON features FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Test cases policies
CREATE POLICY "Users can read all test cases" 
  ON test_cases FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create test cases" 
  ON test_cases FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update test cases" 
  ON test_cases FOR UPDATE 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete test cases" 
  ON test_cases FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Test executions policies
CREATE POLICY "Users can read all test executions" 
  ON test_executions FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can create test executions" 
  ON test_executions FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update their own test executions" 
  ON test_executions FOR UPDATE 
  USING (
    auth.role() = 'authenticated' AND 
    (executed_by = auth.uid()::text OR 
     EXISTS (
       SELECT 1 FROM user_profiles 
       WHERE id = auth.uid() AND role IN ('admin', 'lead')
     ))
  );

CREATE POLICY "Admins can delete test executions" 
  ON test_executions FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Integrations policies
CREATE POLICY "Users can read integrations" 
  ON integrations FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins and leads can manage integrations" 
  ON integrations FOR ALL 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'lead')
    )
  );

-- Entity configurations policies
CREATE POLICY "Users can read entity configurations" 
  ON entity_configurations FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage entity configurations" 
  ON entity_configurations FOR ALL 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- User profiles policies
CREATE POLICY "Users can read all profiles" 
  ON user_profiles FOR SELECT 
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can update their own profile" 
  ON user_profiles FOR UPDATE 
  USING (auth.uid() = id);

CREATE POLICY "Admins can manage all profiles" 
  ON user_profiles FOR ALL 
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Audit logs policies (read-only for all authenticated users)
CREATE POLICY "Users can read audit logs" 
  ON audit_logs FOR SELECT 
  USING (auth.role() = 'authenticated');

-- Function to automatically create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, role)
  VALUES (new.id, new.email, 'tester');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();