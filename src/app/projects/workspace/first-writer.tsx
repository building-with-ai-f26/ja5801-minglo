export function FirstWriter() {
  return (
    <div className="field">
      <label htmlFor="first-writer">Who will draft the first version?</label>
      <select
        id="first-writer"
        name="firstWriter"
        defaultValue="me"
        aria-describedby="first-writer-help"
      >
        <option value="me">I’ll draft it</option>
        <option value="team">Choose a teammate after they join</option>
      </select>
      <small id="first-writer-help">
        Your project name and outcome become the first task. You can edit it
        later.
      </small>
    </div>
  );
}
